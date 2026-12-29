import { Controller, Get, Post, Param, Req, Res, Header, UseGuards } from '@nestjs/common';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { renderGuestListPage, renderListNotFoundPage, GuestListPageModel } from './helpers/guest-list-page';
import { getGuestListPageStrings, resolveGuestListLang } from './helpers/guest-list-page-i18n';

/**
 * The public, unauthenticated guest view of one shopping list
 * (shopping-list-guest-share-link) — see
 * docs/contracts/shopping-list-guest-share-link.md. Mirrors the isolation
 * posture of `receipt-split/guest.controller.ts` (the app's other
 * unauthenticated surface): a guest has no account and never will, so treat
 * every line as security-sensitive — never expose accountId, member names,
 * or anything about the account beyond this one list's own item labels and the
 * prices members typed onto it (plus the account currency they are in).
 *
 * Deliberately only three routes (`GET /:token`, `GET /:token/items/:itemId/photo`,
 * `POST /:token/items/:itemId/toggle`) — no JSON variant, same "unused public read endpoint is attack surface for
 * free" rule `GuestController` states.
 */
@Controller('sl')
export class ShoppingListGuestController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves a token to a usable list + its live items, or `null` for an
   * unknown token, a revoked one (guestToken no longer matches anything), or
   * one whose list is now archived/deleted. All collapse to the same `null`
   * — never confirm to an outside visitor that a link *used to* work.
   *
   * Single query (unlike `GuestController.findUsableParticipant`'s
   * deliberate two-query split): that split exists to keep a receipt split's
   * "is this link dead" from being a timing oracle on a page that carries
   * payment-status signal. A shopping-list guest link protects no money and
   * no other-party financial data — the worst a timing difference could
   * reveal here is "a token existed at some point," which isn't sensitive.
   */
  private async findUsableList(token: string) {
    return this.prisma.shoppingList.findFirst({
      where: { guestToken: token, isDeleted: false, isArchived: false, account: { archivedAt: null } },
      select: {
        id: true,
        name: true,
        account: { select: { currencyCode: true } },
        items: {
          where: { isDeleted: false },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: { id: true, rawLabel: true, quantity: true, unitPrice: true, linkUrl: true, photoKey: true, isChecked: true },
        },
      },
    });
  }

  private buildModel(
    list: {
      id: string;
      name: string;
      account: { currencyCode: string };
      items: { id: string; rawLabel: string; quantity: unknown; unitPrice: unknown; linkUrl?: string | null; photoKey?: string | null; isChecked: boolean }[];
    },
    token: string,
  ): GuestListPageModel {
    return {
      listName: list.name,
      currencyCode: list.account.currencyCode,
      items: list.items.map((item) => ({
        id: item.id,
        rawLabel: item.rawLabel,
        quantity: Number(item.quantity),
        unitPrice: item.unitPrice == null ? null : Number(item.unitPrice),
        linkUrl: item.linkUrl ?? null,
        photoKey: item.photoKey ?? null,
        isChecked: item.isChecked,
      })),
      itemsBase: `/sl/${token}/items`,
    };
  }

  @Get(':token')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Header('Content-Type', 'text/html; charset=utf-8')
  // Item prices and a total, but no member names and nothing about the
  // account's own money — still a public link
  // someone else could be handed after us on a shared device, so keep the
  // same posture: no caching.
  @Header('Cache-Control', 'no-store')
  async guestPage(@Param('token') token: string, @Req() req: Request): Promise<string> {
    const strings = getGuestListPageStrings(resolveGuestListLang(req));
    const list = await this.findUsableList(token);
    if (!list) return renderListNotFoundPage(strings);
    return renderGuestListPage(this.buildModel(list, token), strings);
  }

  /** An item's photo, scoped to this token's list exactly as the toggle below is. */
  @Get(':token/items/:itemId/photo')
  @UseGuards(ThrottlerGuard)
  // One page view loads one image per item, so the page's own limit would cut a long list short.
  @Throttle({ default: { limit: 200, ttl: 60000 } })
  async itemPhoto(
    @Param('token') token: string,
    @Param('itemId') itemId: string,
    @Res() res: Response,
  ): Promise<void> {
    const photo = await this.prisma.shoppingListItemPhoto.findFirst({
      where: {
        itemId,
        item: {
          isDeleted: false,
          photoKey: { not: null },
          shoppingList: { guestToken: token, isDeleted: false, isArchived: false, account: { archivedAt: null } },
        },
      },
      select: { data: true, mimeType: true },
    });
    if (!photo) {
      res.status(404).end();
      return;
    }
    res.set({ 'Content-Type': photo.mimeType, 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' });
    res.send(Buffer.from(photo.data));
  }

  /**
   * `itemId` is re-scoped to `shoppingListId: list.id` (never just looked up
   * on its own) — the one IDOR-shaped risk in this feature: a token only
   * proves "you may see and toggle items belonging to THIS list," so a bare
   * itemId from another list must never be honored.
   */
  @Post(':token/items/:itemId/toggle')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async toggleItem(
    @Param('token') token: string,
    @Param('itemId') itemId: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const strings = getGuestListPageStrings(resolveGuestListLang(req));
    const list = await this.findUsableList(token);
    if (!list) {
      res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.send(renderListNotFoundPage(strings));
      return;
    }

    const item = list.items.find((i) => i.id === itemId);
    if (item) {
      // Same syncVersion-bump convention as ShoppingListService.updateItem,
      // so a real member's next pull picks up the change through the
      // ordinary REST pull-merge this module already uses — no `/sync`
      // machinery involved. A double-submit toggling twice is harmless (no
      // visible net change), and the redirect below stops a refresh from repeating it.
      await this.prisma.shoppingListItem.update({
        where: { id: item.id },
        data: { isChecked: !item.isChecked, syncVersion: { increment: 1 } },
      });
    }

    // Post/Redirect/Get: rendering the page straight from the POST left the
    // browser on the toggle URL, so a refresh re-submitted the form and flipped
    // the item straight back.
    res.set('Cache-Control', 'no-store');
    res.redirect(303, `/sl/${encodeURIComponent(token)}`);
  }
}
