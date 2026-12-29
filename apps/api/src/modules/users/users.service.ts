import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { GroupOwnershipService } from '../groups/group-ownership.service';
import type { SettleMethod } from '@budget/shared-types';
import { AcquisitionDto } from '../auth/dto';
import { isNudgePaused, parsePauseDate } from '../notifications/nudge-pause.util';

/**
 * What "end every session" writes. Restore credentials go in the same statement: they mint a full
 * session without a password, so one left behind would outlive the revocation. Every bump of
 * `tokenVersion` must use this.
 */
const REVOKE_SESSIONS = {
  tokenVersion: { increment: 1 },
  restoreCredentials: { deleteMany: {} },
};

interface CreateUserData {
  email: string;
  passwordHash?: string;
  name: string;
  currencyCode?: string;
  timezone?: string;
  language?: string;
  googleId?: string;
  isVerified?: boolean;
  emailVerificationCode?: string;
  emailVerificationExpiresAt?: Date;
  contributeCommunityPrices?: boolean;
  themeMode?: string;
  accentColor?: string | null;
  paymentMethod?: SettleMethod | null;
  paymentHandle?: string | null;
  inflationCountry?: string | null;
  leafletConsentNoticeAt?: Date;
  acquisitionSource?: string;
  acquisitionLocation?: string;
  acquisitionLanguage?: string;
  acquisitionPlan?: string;
  acquisitionReferrerRaw?: string;
}

import { isValidMinuteOfDay } from '../notifications/quiet-hours.util';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly groupOwnership: GroupOwnershipService,
  ) {}

  async create(data: CreateUserData) {
    return this.prisma.user.create({
      data: {
        email: data.email,
        passwordHash: data.passwordHash ?? null,
        name: data.name,
        currencyCode: data.currencyCode || 'USD',
        timezone: data.timezone || 'UTC',
        language: data.language || 'en',
        googleId: data.googleId,
        isVerified: data.isVerified ?? false,
        emailVerificationCode: data.emailVerificationCode,
        emailVerificationExpiresAt: data.emailVerificationExpiresAt,
        acquisitionSource: data.acquisitionSource,
        acquisitionLocation: data.acquisitionLocation,
        acquisitionLanguage: data.acquisitionLanguage,
        acquisitionPlan: data.acquisitionPlan,
        acquisitionReferrerRaw: data.acquisitionReferrerRaw,
      },
    });
  }

  async search(callerId: string, query: string) {
    const q = query?.trim() ?? '';
    if (q.length < 2) return [];

    const users = await this.prisma.user.findMany({
      where: {
        id: { not: callerId },
        isActive: true,
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: { id: true, name: true, email: true },
      take: 20,
    });

    return users;
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
    });
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async findByGoogleId(googleId: string) {
    return this.prisma.user.findUnique({
      where: { googleId },
    });
  }

  async update(id: string, data: Partial<CreateUserData>) {
    return this.prisma.user.update({
      where: { id },
      data,
    });
  }

  /**
   * "Sign out of all other devices": one atomic increment revokes every token issued before.
   * Returns the row so the caller signs the current device's fresh tokens at the NEW version.
   */
  async bumpTokenVersion(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: REVOKE_SESSIONS,
    });
  }

  /**
   * A password changed from Settings. One statement with the revocation, and pending reset and
   * e-mail-change codes go too: they were requested under the old password.
   */
  async setPasswordAndRevoke(id: string, passwordHash: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        passwordHash,
        passwordResetCode: null,
        passwordResetExpiresAt: null,
        emailChangePending: null,
        emailChangeCode: null,
        emailChangeExpiresAt: null,
        ...REVOKE_SESSIONS,
      },
    });
  }

  async updatePasswordReset(id: string, data: {
    passwordResetCode: string | null;
    passwordResetExpiresAt: Date | null;
    passwordHash?: string;
  }) {
    return this.prisma.user.update({
      where: { id },
      // A new password revokes every session issued under the old one (ABA-809).
      data: data.passwordHash ? { ...data, ...REVOKE_SESSIONS } : data,
    });
  }

  /**
   * Google sign-in claiming an account that was registered but never verified (ABA-808).
   * Anyone can register any address with a password of their choosing; until now the
   * auto-link marked such an account verified and LEFT that password working, so whoever
   * had pre-registered the owner's e-mail could sign in after the owner did. Google has
   * just proven the owner controls the address, so the unproven password and every
   * pending code are dropped; the owner can set a password later through reset.
   */
  async claimUnverifiedForGoogle(id: string, googleId: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        googleId,
        isVerified: true,
        passwordHash: null,
        emailVerificationCode: null,
        emailVerificationExpiresAt: null,
        passwordResetCode: null,
        passwordResetExpiresAt: null,
        emailChangePending: null,
        emailChangeCode: null,
        emailChangeExpiresAt: null,
      },
    });
  }

  async updateEmailVerification(id: string, data: {
    isVerified?: boolean;
    emailVerificationCode: string | null;
    emailVerificationExpiresAt: Date | null;
  }) {
    return this.prisma.user.update({
      where: { id },
      data,
    });
  }

  async updateLastSync(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: { lastSyncAt: new Date() },
    });
  }

  async updatePushToken(id: string, pushToken: string | null) {
    return this.prisma.user.update({
      where: { id },
      data: { pushToken },
    });
  }

  /**
   * Late attribution for a user who registered before install-referrer capture shipped.
   *
   * The `acquisitionSource: null` filter is doing real work: it makes first-touch
   * STRUCTURAL rather than a read-then-write that two concurrent calls could race,
   * and it means an already-attributed user can never be relabelled by a later claim.
   * A no-op write is a success — whether this call won is not something the caller
   * can act on, so nothing is returned.
   */
  async updateAcquisition(userId: string, dto: AcquisitionDto): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id: userId, acquisitionSource: null },
      data: {
        acquisitionSource: dto.src,
        acquisitionLocation: dto.loc,
        acquisitionLanguage: dto.lang,
        acquisitionPlan: dto.plan,
        acquisitionReferrerRaw: dto.referrerRaw,
      },
    });
  }

  async getNotificationPreferences(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        notifyBudgetAlerts: true,
        notifySharedActivity: true,
        notifyDebtReminders: true,
        notifyRecurringExpenses: true,
        notifySubscriptionRenewals: true,
        notifyAnomalyAlerts: true,
        notifyTrackingGap: true,
        notifyPurchaseRequests: true,
        notifyTripSettleUp: true,
        notifyShoppingReminders: true,
        notifyShoppingDeals: true,
        notifyInflationShield: true,
        notifyMonthlyWrapped: true,
        notifyMonthEndCloseout: true,
        notifyGroupActivity: true,
        notifyGroupReminders: true,
        notifyLeafletPromos: true,
        quietHoursEnabled: true,
        quietHoursStart: true,
        quietHoursEnd: true,
        nudgesPausedUntil: true,
      },
    });
    const pausedUntil = user?.nudgesPausedUntil && isNudgePaused(user.nudgesPausedUntil) ? user.nudgesPausedUntil : null;
    return {
      nudgesPausedUntil: pausedUntil ? pausedUntil.toISOString().slice(0, 10) : null,
      budgetAlerts: user?.notifyBudgetAlerts ?? true,
      sharedAccountActivity: user?.notifySharedActivity ?? true,
      debtReminders: user?.notifyDebtReminders ?? true,
      recurringExpenses: user?.notifyRecurringExpenses ?? true,
      subscriptionRenewals: user?.notifySubscriptionRenewals ?? true,
      anomalyAlerts: user?.notifyAnomalyAlerts ?? true,
      trackingGap: user?.notifyTrackingGap ?? true,
      purchaseRequests: user?.notifyPurchaseRequests ?? true,
      tripSettleUp: user?.notifyTripSettleUp ?? true,
      shoppingReminders: user?.notifyShoppingReminders ?? true,
      shoppingDeals: user?.notifyShoppingDeals ?? true,
      inflationShield: user?.notifyInflationShield ?? true,
      monthlyWrapped: user?.notifyMonthlyWrapped ?? true,
      monthEndCloseout: user?.notifyMonthEndCloseout ?? true,
      groupActivity: user?.notifyGroupActivity ?? true,
      groupReminders: user?.notifyGroupReminders ?? true,
      leafletPromos: user?.notifyLeafletPromos ?? true,
      quietHoursEnabled: user?.quietHoursEnabled ?? false,
      quietHoursStart: user?.quietHoursStart ?? 1320,
      quietHoursEnd: user?.quietHoursEnd ?? 480,
    };
  }

  async updateNotificationPreferences(
    userId: string,
    prefs: { budgetAlerts?: boolean; sharedAccountActivity?: boolean; debtReminders?: boolean; recurringExpenses?: boolean; subscriptionRenewals?: boolean; anomalyAlerts?: boolean; trackingGap?: boolean; purchaseRequests?: boolean; tripSettleUp?: boolean; shoppingReminders?: boolean; shoppingDeals?: boolean; inflationShield?: boolean; monthlyWrapped?: boolean; monthEndCloseout?: boolean; groupActivity?: boolean; groupReminders?: boolean; leafletPromos?: boolean; quietHoursEnabled?: boolean; quietHoursStart?: number; quietHoursEnd?: number; nudgesPausedUntil?: string | null },
  ) {
    const data: Record<string, boolean | number | Date | null> = {};
    if (prefs.nudgesPausedUntil !== undefined) {
      if (prefs.nudgesPausedUntil === null) data.nudgesPausedUntil = null;
      else {
        try {
          data.nudgesPausedUntil = parsePauseDate(String(prefs.nudgesPausedUntil));
        } catch (e) {
          throw new BadRequestException((e as Error).message);
        }
      }
    }
    for (const k of ['quietHoursStart', 'quietHoursEnd'] as const) {
      if (prefs[k] !== undefined && !isValidMinuteOfDay(prefs[k])) {
        throw new BadRequestException(`${k} must be an integer between 0 and 1439`);
      }
    }
    if (prefs.quietHoursEnabled !== undefined) data.quietHoursEnabled = !!prefs.quietHoursEnabled;
    if (prefs.quietHoursStart !== undefined) data.quietHoursStart = prefs.quietHoursStart;
    if (prefs.quietHoursEnd !== undefined) data.quietHoursEnd = prefs.quietHoursEnd;
    if (prefs.budgetAlerts !== undefined) data.notifyBudgetAlerts = prefs.budgetAlerts;
    if (prefs.sharedAccountActivity !== undefined) data.notifySharedActivity = prefs.sharedAccountActivity;
    if (prefs.debtReminders !== undefined) data.notifyDebtReminders = prefs.debtReminders;
    if (prefs.recurringExpenses !== undefined) data.notifyRecurringExpenses = prefs.recurringExpenses;
    if (prefs.subscriptionRenewals !== undefined) data.notifySubscriptionRenewals = prefs.subscriptionRenewals;
    if (prefs.anomalyAlerts !== undefined) data.notifyAnomalyAlerts = prefs.anomalyAlerts;
    if (prefs.trackingGap !== undefined) data.notifyTrackingGap = prefs.trackingGap;
    if (prefs.purchaseRequests !== undefined) data.notifyPurchaseRequests = prefs.purchaseRequests;
    if (prefs.tripSettleUp !== undefined) data.notifyTripSettleUp = prefs.tripSettleUp;
    if (prefs.shoppingReminders !== undefined) data.notifyShoppingReminders = prefs.shoppingReminders;
    if (prefs.shoppingDeals !== undefined) data.notifyShoppingDeals = prefs.shoppingDeals;
    if (prefs.inflationShield !== undefined) data.notifyInflationShield = prefs.inflationShield;
    if (prefs.monthlyWrapped !== undefined) data.notifyMonthlyWrapped = prefs.monthlyWrapped;
    if (prefs.monthEndCloseout !== undefined) data.notifyMonthEndCloseout = prefs.monthEndCloseout;
    if (prefs.groupActivity !== undefined) data.notifyGroupActivity = prefs.groupActivity;
    if (prefs.groupReminders !== undefined) data.notifyGroupReminders = prefs.groupReminders;
    if (prefs.leafletPromos !== undefined) data.notifyLeafletPromos = prefs.leafletPromos;

    await this.prisma.user.update({ where: { id: userId }, data });
    return this.getNotificationPreferences(userId);
  }

  async updateAiResponseMode(userId: string, mode: string) {
    const validModes = ['simple', 'balanced', 'expert'];
    if (!validModes.includes(mode)) {
      throw new BadRequestException(`Invalid AI response mode: ${mode}. Must be one of: ${validModes.join(', ')}`);
    }
    return this.prisma.user.update({
      where: { id: userId },
      data: { aiResponseMode: mode },
    });
  }

  async updateAiModel(userId: string, model: string) {
    const validModels = ['fast', 'balanced', 'quality'];
    if (!validModels.includes(model)) {
      throw new BadRequestException(`Invalid AI model: ${model}. Must be one of: ${validModels.join(', ')}`);
    }
    return this.prisma.user.update({
      where: { id: userId },
      data: { aiModel: model },
    });
  }

  async updateEmailChange(id: string, data: {
    emailChangePending: string | null;
    emailChangeCode: string | null;
    emailChangeExpiresAt: Date | null;
    email?: string;
  }) {
    return this.prisma.user.update({
      where: { id },
      // Moving the account to a new address revokes every session issued before (ABA-809).
      data: data.email ? { ...data, ...REVOKE_SESSIONS } : data,
    });
  }

  /**
   * Self-service account deletion is SOFT (isActive=false, nothing cascades). Groups the user owns
   * are handed on FIRST (ABA-650), or they would be left headless: nobody could rotate, archive,
   * reset or remove anyone. A failure there aborts before the account changes.
   *
   * The user's support thread is hard-deleted here (its messages cascade by FK) in the same
   * transaction, so a deactivated account leaves no support conversation behind.
   */
  async deactivate(id: string) {
    // ABA-650: one transaction. Owned groups pass on and the user's group identity is anonymized
    // (like the admin hard delete) together with the account change, so nothing is left half-done.
    return this.groupOwnership.leavePlatform(id, { anonymize: true }, async (tx) => {
      await tx.supportThread.deleteMany({ where: { userId: id } });
      return tx.user.update({ where: { id }, data: { isActive: false } });
    });
  }

  /** Every account this user belongs to — used to bust per-account real-salary caches. */
  async listAccountIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.accountMember.findMany({ where: { userId }, select: { accountId: true } });
    return rows.map((r) => r.accountId);
  }

  /** Ordered by `sortOrder` — the order the caller set via `replacePaymentMethods`. */
  async getPaymentMethods(userId: string): Promise<{ method: SettleMethod; handle: string }[]> {
    return this.prisma.userPaymentMethod.findMany({
      where: { userId },
      orderBy: { sortOrder: 'asc' },
      select: { method: true, handle: true },
    });
  }

  /**
   * Replaces the caller's whole payment-method list in one atomic delete-then-create
   * transaction, AND clears the legacy `paymentMethod`/`paymentHandle` pair in the same
   * transaction. Once a caller has saved through this endpoint (even to an empty list),
   * the list is the sole source of truth — leaving the legacy pair populated would let
   * `GuestController.resolvePayer`'s fallback silently resurrect a value the user
   * believes they removed (e.g. they add `blik` to the list, later delete it, and the
   * guest page falls back to a stale legacy `revolut` they never touched here). Nothing
   * here can hit a unique-constraint P2002 in the normal case — the DTO already rejects
   * a duplicate `method` before this runs — so there is no catch-and-recover to place
   * outside the transaction (a poisoned-tx P2002 recovery only matters when a genuine
   * race is possible, e.g. two concurrent replace calls; each such call fully replaces
   * the set under its own transaction, so the last writer wins cleanly).
   */
  async replacePaymentMethods(
    userId: string,
    methods: { method: SettleMethod; handle: string }[],
  ): Promise<{ method: SettleMethod; handle: string }[]> {
    await this.prisma.$transaction([
      this.prisma.userPaymentMethod.deleteMany({ where: { userId } }),
      this.prisma.userPaymentMethod.createMany({
        data: methods.map((m, index) => ({
          userId,
          method: m.method,
          handle: m.handle,
          sortOrder: index,
        })),
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { paymentMethod: null, paymentHandle: null },
      }),
    ]);
    return this.getPaymentMethods(userId);
  }
}
