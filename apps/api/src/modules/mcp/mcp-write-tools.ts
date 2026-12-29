import { randomUUID } from 'crypto';
import { z } from 'zod';
import { PUBLIC_MERCHANT_MAX, PublicExpenseCreateDto, PublicExpenseUpdateDto } from '../public-api/dto/public-expense.dto';
import { PublicIncomeCreateDto, PublicIncomeUpdateDto } from '../public-api/dto/public-income.dto';
import type { AuthorizedContext } from '../public-api/public-api-authorizer.service';
import { PublicApiError } from '../public-api/public-api-error';
import { validatePublicBody } from '../public-api/public-body-validation';
import { isURL } from 'class-validator';
import { ITEM_LINK_URL_OPTIONS } from '../shopping-list/dto';
import {
  addPublicShoppingItems,
  createPublicShoppingList,
  isEmptyShoppingChange,
  PHOTOS_PER_ADD_MAX,
  removePublicShoppingItem,
  updatePublicShoppingItem,
} from '../public-api/public-shopping-write';
import { readPublicExpense, readPublicIncome } from '../public-api/public-read.views';
import type { PublicWriteContext } from '../public-api/public-write.shared';
import { tool, type McpToolSpec } from './mcp-tool-spec';

/**
 * The MCP write tools (ABA-990). Design: docs/superpowers/specs/2026-12-21-mcp-write-tools-design.md.
 *
 * - Granted only when the user turned on "Allow changes" on the consent page (the `*:write` scopes);
 *   every call still authorizes through the shared authorizer, scope by scope.
 * - Expense and income arguments are validated with the `/public/v1` DTO classes (`validatePublicBody`)
 *   and written through the same adapters as the REST routes, so both surfaces accept, refuse and record
 *   ("Added via <app>") exactly alike.
 * - A text-encrypted (tier 1) account is read-only, as `PublicWriteGuard` makes it on REST.
 */

const WRITES = 'Changes the user\'s data: the assistant must have the user\'s go-ahead for this exact change.';
const ACCOUNT = 'Pass `account_id` (an id from list_accounts) when the connection covers more than one account.';
const MONEY = 'Decimal string with at most 2 decimal places, e.g. "12.50"';
const ADDED_VIA = 'The row shows "Added via" with this assistant\'s name in the app.';

const sentences = (...parts: string[]) => parts.join(' ');

const accountIdInput = z
  .string()
  .trim()
  .uuid({ message: 'account_id must be one account id (a UUID) from list_accounts' })
  .optional()
  .describe('The account to change: an `id` from list_accounts. May be omitted only when the connection covers a single account.');
const idInput = (what: string, from: string) =>
  z.string().trim().uuid({ message: `id must be the ${what} id (a UUID)` }).describe(`The ${what} id, from ${from}.`);
const idempotencyInput = z
  .string()
  .uuid()
  .optional()
  .describe(
    'A UUID you generate for this one creation. Send the same value again when retrying the same request and the first record is returned instead of a duplicate. Without it a retry creates a second record.',
  );
const moneyInput = (what: string) => z.string().max(20).describe(`${what}. ${MONEY}.`);
const currencyInput = z.string().length(3).describe("ISO 4217 code in upper case, e.g. PLN. Default: the account's currency.");
const dateInput = z.string().describe('YYYY-MM-DD.');
const tagIdsInput = z.array(z.string().uuid()).max(20).describe('Tag ids from list_tags; replaces the whole set.');

function refuseEncrypted(auth: AuthorizedContext): void {
  if (auth.oauth.encryptionTier >= 1) {
    throw new PublicApiError(403, 'account_encrypted', 'This account is end-to-end encrypted and is read-only through the connector.');
  }
}

function writeContext(auth: AuthorizedContext): PublicWriteContext {
  return { accountId: auth.accountId!, userId: auth.user.id, clientDbId: auth.oauth.clientDbId };
}

/** Drops the keys the model did not send, so the DTO sees exactly the fields to change. */
function defined(args: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of keys) if (args[k] !== undefined) out[k] = args[k];
  return out;
}

const EXPENSE_CREATE_FIELDS = ['amount', 'currency', 'date', 'time', 'category_id', 'description', 'merchant', 'notes', 'tag_ids', 'project_id', 'items'] as const;
const EXPENSE_UPDATE_FIELDS = ['amount', 'currency', 'date', 'time', 'category_id', 'description', 'merchant', 'notes', 'tag_ids', 'project_id'] as const;
const INCOME_CREATE_FIELDS = ['amount', 'currency', 'date', 'category_id', 'description', 'notes', 'tag_ids', 'project_id'] as const;
const INCOME_UPDATE_FIELDS = INCOME_CREATE_FIELDS;

const linkInput = z.string().trim().max(2048).refine((v) => isURL(v, ITEM_LINK_URL_OPTIONS), 'link must be an http(s) address').describe('Web page of the product, e.g. the shop page.');
const photoUrlInput = z
  .string()
  .trim()
  .max(2048)
  .regex(/^https:\/\/\S+$/i, 'photo_url must be an https address')
  .describe('Direct public https address of the product image itself (JPEG, PNG or WebP, at most 1.5 MB), not of a web page. A copy is stored. A picture attached to the chat cannot be sent.');

const nullable = <T extends z.ZodTypeAny>(t: T, what: string) => t.nullable().optional().describe(`${what} Send null to clear it.`);

export const MCP_WRITE_TOOLS: readonly McpToolSpec[] = [
  // ── expenses ──────────────────────────────────────────────────────────────
  tool({
    name: 'create_expense',
    title: 'Add an expense',
    description: sentences(
      'Records a new expense in one account and returns it as get_expense shows it.',
      'Use list_categories, list_tags and list_projects for the ids. Line items are optional.',
      ADDED_VIA,
      ACCOUNT,
      WRITES,
    ),
    scopes: ['expenses:write'],
    effect: 'create',
    input: {
      account_id: accountIdInput,
      idempotency_key: idempotencyInput,
      amount: moneyInput('Total paid, > 0'),
      currency: currencyInput.optional(),
      date: dateInput,
      time: z.string().optional().describe('HH:mm, 24-hour.'),
      category_id: z.string().uuid().optional().describe('An expense category id from list_categories.'),
      description: z.string().max(500).optional().describe('What was bought.'),
      merchant: z.string().max(PUBLIC_MERCHANT_MAX).optional().describe('Shop or payee.'),
      notes: z.string().max(2000).optional(),
      tag_ids: tagIdsInput.optional(),
      project_id: z.string().uuid().optional().describe('A project id from list_projects.'),
      items: z
        .array(
          z.object({
            description: z.string().describe('Line text.'),
            quantity: z.string().optional().describe('Decimal string, up to 3 places, > 0. Default "1".'),
            unit_price: z.string().optional().describe(`${MONEY}.`),
            total_price: z.string().describe(`Line total. ${MONEY}.`),
          }),
        )
        .max(500)
        .optional()
        .describe('Receipt line items.'),
    },
    run: async (d, auth, a) => {
      refuseEncrypted(auth);
      const body = await validatePublicBody(PublicExpenseCreateDto, defined(a, EXPENSE_CREATE_FIELDS));
      const ctx = writeContext(auth);
      const { id, isNew } = await d.expenseWriter.create(ctx, a.idempotency_key ?? randomUUID(), body);
      const json = await readPublicExpense(d.prisma, ctx.accountId, auth.oauth.encryptionTier, id);
      return {
        json: json as unknown as Record<string, unknown>,
        summary: `${isNew ? 'Added' : 'Already added (same idempotency_key)'}: expense ${json.id}, ${json.amount} ${json.currency} on ${json.date}.`,
      };
    },
  }),

  tool({
    name: 'update_expense',
    title: 'Change an expense',
    description: sentences(
      'Changes the fields you send on one expense; the others stay as they are. Line items cannot be changed here.',
      'A share of a shared group expense keeps the amount, currency and date the group sets.',
      ACCOUNT,
      WRITES,
    ),
    scopes: ['expenses:write'],
    effect: 'update',
    input: {
      account_id: accountIdInput,
      id: idInput('expense', 'list_expenses'),
      amount: moneyInput('New total, > 0').optional(),
      currency: currencyInput.optional(),
      date: dateInput.optional(),
      time: nullable(z.string(), 'HH:mm.'),
      category_id: nullable(z.string().uuid(), 'Expense category id.'),
      description: nullable(z.string().max(500), 'What was bought.'),
      merchant: nullable(z.string().max(PUBLIC_MERCHANT_MAX), 'Shop or payee.'),
      notes: nullable(z.string().max(2000), 'Notes.'),
      tag_ids: tagIdsInput.optional(),
      project_id: nullable(z.string().uuid(), 'Project id.'),
    },
    run: async (d, auth, a) => {
      refuseEncrypted(auth);
      const changes = defined(a, EXPENSE_UPDATE_FIELDS);
      if (Object.keys(changes).length === 0) {
        throw new PublicApiError(400, 'validation_failed', 'Send at least one field to change.', { fields: { _: ['no field to change'] } });
      }
      const body = await validatePublicBody(PublicExpenseUpdateDto, changes);
      const ctx = writeContext(auth);
      await d.expenseWriter.update(ctx, a.id, body);
      const json = await readPublicExpense(d.prisma, ctx.accountId, auth.oauth.encryptionTier, a.id);
      return { json: json as unknown as Record<string, unknown>, summary: `Changed expense ${json.id}: ${json.amount} ${json.currency} on ${json.date}.` };
    },
  }),

  tool({
    name: 'delete_expense',
    title: 'Delete an expense',
    description: sentences('Deletes one expense (with its line items) from the account. It cannot be restored through the connector.', ACCOUNT, WRITES),
    scopes: ['expenses:write'],
    effect: 'delete',
    input: { account_id: accountIdInput, id: idInput('expense', 'list_expenses') },
    run: async (d, auth, a) => {
      refuseEncrypted(auth);
      await d.expenseWriter.remove(writeContext(auth), a.id);
      return { json: { id: a.id, deleted: true }, summary: `Deleted expense ${a.id}.` };
    },
  }),

  // ── incomes ───────────────────────────────────────────────────────────────
  tool({
    name: 'create_income',
    title: 'Add an income',
    description: sentences(
      'Records a new income in one account and returns it as get_income shows it. Use list_categories with type=income for the category id.',
      ADDED_VIA,
      ACCOUNT,
      WRITES,
    ),
    scopes: ['incomes:write'],
    effect: 'create',
    input: {
      account_id: accountIdInput,
      idempotency_key: idempotencyInput,
      amount: moneyInput('Amount received, > 0'),
      currency: currencyInput.optional(),
      date: dateInput,
      category_id: z.string().uuid().optional().describe('An income category id from list_categories (type=income).'),
      description: z.string().max(500).optional(),
      notes: z.string().max(2000).optional(),
      tag_ids: tagIdsInput.optional(),
      project_id: z.string().uuid().optional().describe('A project id from list_projects.'),
    },
    run: async (d, auth, a) => {
      refuseEncrypted(auth);
      const body = await validatePublicBody(PublicIncomeCreateDto, defined(a, INCOME_CREATE_FIELDS));
      const ctx = writeContext(auth);
      const { id, isNew } = await d.incomeWriter.create(ctx, a.idempotency_key ?? randomUUID(), body);
      const json = await readPublicIncome(d.prisma, ctx.accountId, auth.oauth.encryptionTier, id);
      return {
        json: json as unknown as Record<string, unknown>,
        summary: `${isNew ? 'Added' : 'Already added (same idempotency_key)'}: income ${json.id}, ${json.amount} ${json.currency} on ${json.date}.`,
      };
    },
  }),

  tool({
    name: 'update_income',
    title: 'Change an income',
    description: sentences(
      'Changes the fields you send on one income; the others stay as they are. A transfer between the user\'s own accounts cannot be changed.',
      ACCOUNT,
      WRITES,
    ),
    scopes: ['incomes:write'],
    effect: 'update',
    input: {
      account_id: accountIdInput,
      id: idInput('income', 'list_incomes'),
      amount: moneyInput('New amount, > 0').optional(),
      currency: currencyInput.optional(),
      date: dateInput.optional(),
      category_id: nullable(z.string().uuid(), 'Income category id.'),
      description: nullable(z.string().max(500), 'Description.'),
      notes: nullable(z.string().max(2000), 'Notes.'),
      tag_ids: tagIdsInput.optional(),
      project_id: nullable(z.string().uuid(), 'Project id.'),
    },
    run: async (d, auth, a) => {
      refuseEncrypted(auth);
      const changes = defined(a, INCOME_UPDATE_FIELDS);
      if (Object.keys(changes).length === 0) {
        throw new PublicApiError(400, 'validation_failed', 'Send at least one field to change.', { fields: { _: ['no field to change'] } });
      }
      const body = await validatePublicBody(PublicIncomeUpdateDto, changes);
      const ctx = writeContext(auth);
      await d.incomeWriter.update(ctx, a.id, body);
      const json = await readPublicIncome(d.prisma, ctx.accountId, auth.oauth.encryptionTier, a.id);
      return { json: json as unknown as Record<string, unknown>, summary: `Changed income ${json.id}: ${json.amount} ${json.currency} on ${json.date}.` };
    },
  }),

  tool({
    name: 'delete_income',
    title: 'Delete an income',
    description: sentences('Deletes one income from the account. A transfer between the user\'s own accounts cannot be deleted here.', ACCOUNT, WRITES),
    scopes: ['incomes:write'],
    effect: 'delete',
    input: { account_id: accountIdInput, id: idInput('income', 'list_incomes') },
    run: async (d, auth, a) => {
      refuseEncrypted(auth);
      await d.incomeWriter.remove(writeContext(auth), a.id);
      return { json: { id: a.id, deleted: true }, summary: `Deleted income ${a.id}.` };
    },
  }),

  // ── shopping list ─────────────────────────────────────────────────────────
  tool({
    name: 'create_shopping_list',
    title: 'Create a shopping list',
    description: sentences(
      'Creates a new, empty shopping list and returns it. Then call add_shopping_items with its `id` as `list_id`.',
      'Check list_shopping_lists first: use an existing list when one fits.',
      ACCOUNT,
      WRITES,
    ),
    scopes: ['shopping:write'],
    effect: 'create',
    input: {
      account_id: accountIdInput,
      idempotency_key: idempotencyInput,
      name: z.string().trim().min(1).max(60).describe('The list name, e.g. "Birthday party".'),
    },
    run: async (d, auth, a) => {
      refuseEncrypted(auth);
      const json = await createPublicShoppingList(
        d.shopping,
        d.prisma,
        { accountId: auth.accountId!, userId: auth.user.id },
        a.name,
        a.idempotency_key,
      );
      return { json: json as unknown as Record<string, unknown>, summary: `Created the shopping list ${json.name} (${json.id}).` };
    },
  }),

  tool({
    name: 'add_shopping_items',
    title: 'Add to a shopping list',
    description: sentences(
      'Adds items to a shopping list: the one in `list_id`, otherwise the account\'s first active list (created if there is none).',
      `Each item may carry a product link and a photo (at most ${PHOTOS_PER_ADD_MAX} photos per call).`,
      'Returns the list as get_shopping_list shows it; `photos_failed` names items added without their photo and why.',
      ACCOUNT,
      WRITES,
    ),
    scopes: ['shopping:write'],
    effect: 'create',
    input: {
      account_id: accountIdInput,
      list_id: z.string().uuid().optional().describe('A list id from list_shopping_lists.'),
      idempotency_key: z
        .string()
        .uuid()
        .optional()
        .describe('A UUID you generate for this one call. Retrying with the same value and the same items adds nothing twice.'),
      items: z
        .array(
          z.object({
            label: z.string().trim().min(1).max(120).describe('What to buy, as the user would write it.'),
            quantity: z.number().positive().max(9999).optional().describe('Default 1.'),
            unit_price: z.number().min(0).max(9_999_999).optional().describe("Expected price per unit, in the account's currency."),
            note: z.string().max(500).optional(),
            link: linkInput.optional(),
            photo_url: photoUrlInput.optional(),
          }),
        )
        .min(1)
        .max(50),
    },
    run: async (d, auth, a) => {
      refuseEncrypted(auth);
      const { list, photosFailed } = await addPublicShoppingItems(
        d.shopping,
        d.shoppingPhotos,
        d.prisma,
        { accountId: auth.accountId!, userId: auth.user.id },
        a.list_id,
        a.idempotency_key,
        a.items,
      );
      const failed = photosFailed.length ? ` Without a photo: ${photosFailed.map((p) => `${p.label} (${p.reason})`).join(', ')}.` : '';
      return {
        json: { ...list, photos_failed: photosFailed },
        summary: `Added ${a.items.length} items to ${list.name}.${failed}`,
      };
    },
  }),

  tool({
    name: 'update_shopping_item',
    title: 'Change a shopping-list item',
    description: sentences(
      'Ticks an item off (`checked: true`) or back, or changes its label, quantity, expected price, note, link or photo. Item ids come from get_shopping_list.',
      ACCOUNT,
      WRITES,
    ),
    scopes: ['shopping:write'],
    effect: 'update',
    input: {
      account_id: accountIdInput,
      item_id: z.string().trim().uuid().describe('An item id from get_shopping_list.'),
      checked: z.boolean().optional().describe('true = bought / ticked off.'),
      label: z.string().trim().min(1).max(120).optional(),
      quantity: z.number().positive().max(9999).optional(),
      unit_price: z.number().min(0).max(9_999_999).nullable().optional().describe('Expected price per unit; null clears it.'),
      note: z.string().max(500).nullable().optional().describe('null clears it.'),
      link: nullable(linkInput, 'Web page of the product (http or https).'),
      photo_url: nullable(photoUrlInput, 'Direct public https address of the product image (JPEG, PNG or WebP, at most 1.5 MB); replaces the photo.'),
    },
    run: async (d, auth, a) => {
      refuseEncrypted(auth);
      if (isEmptyShoppingChange(a)) {
        throw new PublicApiError(400, 'validation_failed', 'Send at least one field to change.', { fields: { _: ['no field to change'] } });
      }
      const item = await updatePublicShoppingItem(d.shopping, d.shoppingPhotos, auth.accountId!, a.item_id, a);
      return {
        // Numbers, as this tool has always answered them; /public/v1 writes them as decimal strings.
        json: { ...item, quantity: Number(item.quantity), unit_price: item.unit_price == null ? null : Number(item.unit_price) },
        summary: `${item.label}: ${item.checked ? 'ticked off' : 'still to buy'}.`,
      };
    },
  }),

  tool({
    name: 'remove_shopping_item',
    title: 'Remove a shopping-list item',
    description: sentences('Removes one item from its shopping list. Item ids come from get_shopping_list.', ACCOUNT, WRITES),
    scopes: ['shopping:write'],
    effect: 'delete',
    input: { account_id: accountIdInput, item_id: z.string().trim().uuid().describe('An item id from get_shopping_list.') },
    run: async (d, auth, a) => {
      refuseEncrypted(auth);
      await removePublicShoppingItem(d.shopping, auth.accountId!, a.item_id);
      return { json: { id: a.item_id, deleted: true }, summary: `Removed item ${a.item_id}.` };
    },
  }),
];
