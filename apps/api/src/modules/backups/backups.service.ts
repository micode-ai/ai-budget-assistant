import { visibleExpenseWhere, runExternalRefLookup } from '../../common/privacy/privacy-context';
import { EXPENSE_NO_BLOB } from '../../common/utils/expense-select';
import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { RestoreBackupDto } from './dto';

/** Thrown inside the restore transaction to force a rollback when any row failed. */
class RestoreAbort extends Error {}

/** Backup primary key → the row it resolved to in the target account. */
interface RestoreIdMaps {
  category: Map<string, string>;
  tag: Map<string, string>;
  project: Map<string, string>;
  child: Map<string, string>;
}

function remap(map: Map<string, string>, id: string | null | undefined): string | null {
  return id ? (map.get(id) ?? null) : null;
}

/** The distinct mapped ids of a join list (`expenseTags`, `projectIncomes`, …); unmapped ones are dropped. */
function mappedIds(map: Map<string, string>, rows: Array<Record<string, unknown>> | undefined, key: string): string[] {
  const out = new Set<string>();
  for (const r of rows ?? []) {
    const id = remap(map, r?.[key] as string | undefined);
    if (id) out.add(id);
  }
  return [...out];
}

const BACKUP_VERSION = 1;
const MAX_BACKUP_SIZE = 50 * 1024 * 1024; // 50MB
const DISCARD_WINDOW_MS = 60 * 60 * 1000;

/** What a set of transactions points at; a category brings its parents. */
function referencedIds(expenses: any[], incomes: any[], categories: Array<{ id: string; parentId?: string | null }>) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const out = { categories: new Set<string>(), tags: new Set<string>(), projects: new Set<string>() };
  const addCategory = (id: string | null | undefined) => {
    while (id && !out.categories.has(id)) {
      out.categories.add(id);
      id = byId.get(id)?.parentId;
    }
  };
  for (const row of [...expenses, ...incomes]) {
    addCategory(row.categoryId);
    for (const item of [...(row.items ?? []), ...(row.categorySplits ?? [])]) addCategory(item.categoryId);
    for (const t of [...(row.expenseTags ?? []), ...(row.incomeTags ?? [])]) out.tags.add(t.tagId);
    for (const p of [...(row.projectExpenses ?? []), ...(row.projectIncomes ?? [])]) out.projects.add(p.projectId);
  }
  return out;
}

@Injectable()
export class BackupsService {
  private readonly logger = new Logger(BackupsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * The backup object of one account. With `authorUserId` (the all-data export of an account the
   * caller does not own) only rows that user authored are read, and children are left out;
   * categories, tags and projects stay whole so those rows can be read.
   */
  async buildBackup(accountId: string, authorUserId?: string) {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionEnabled: true, encryptionTier: true },
    });
    if (!account) throw new NotFoundException('Account not found');

    // Query all entities in parallel. Deliberately NOT exported: inbound e-receipts
    // (inbound_receipts / inbound_mail_addresses, ABA-644) are transient staging rows holding
    // forwarded mail, and a backup file must never carry them.
    const mine = authorUserId ? { userId: authorUserId } : {};
    const [expenses, incomes, budgets, categories, tags, projects, walletBalances, currencyExchanges, children] = await Promise.all([
      this.prisma.expense.findMany({
        // Another member's private expense is left out: a redacted copy in a file would
        // overwrite the real one on restore.
        where: { accountId, isDeleted: false, ...mine, ...visibleExpenseWhere() },
        // Everything but the receipt blob: it is selected away rather than loaded and
        // nulled, so 1.5 MB per receipt never reaches the heap.
        select: {
          ...EXPENSE_NO_BLOB,
          items: { where: { isDeleted: false } },
          expenseTags: { where: { isDeleted: false } },
          expenseChildren: { where: { isDeleted: false, ...(authorUserId ? { childId: { in: [] as string[] } } : {}) } },
          categorySplits: { where: { isDeleted: false } },
          projectExpenses: { where: { isDeleted: false } },
        },
      }),
      this.prisma.income.findMany({
        where: { accountId, isDeleted: false, ...mine },
        include: {
          incomeTags: { where: { isDeleted: false } },
          projectIncomes: { where: { isDeleted: false } },
        },
      }),
      this.prisma.budget.findMany({ where: { accountId, isDeleted: false, ...mine }, include: { periodOverrides: true } }),
      this.prisma.category.findMany({ where: { accountId, isDeleted: false } }),
      this.prisma.tag.findMany({ where: { accountId, isDeleted: false } }),
      this.prisma.project.findMany({ where: { accountId, isDeleted: false } }),
      this.prisma.walletBalance.findMany({ where: { accountId, isDeleted: false, ...mine } }),
      this.prisma.currencyExchange.findMany({ where: { accountId, isDeleted: false, ...mine } }),
      // Child costs: the user's own data, so it belongs in their export (archived ones too).
      authorUserId ? Promise.resolve([]) : this.prisma.child.findMany({ where: { accountId, isDeleted: false } }),
    ]);

    // The binary receipt images are not queried (see `EXPENSE_NO_BLOB` above). They are stored as DB blobs and dominate
    // backup size — a Bytes field serializes to a per-byte integer array (~4-6x
    // its size), which is what pushed backups past the 50 MB limit — and restore
    // never reads them back. Setting to undefined frees the buffers for GC and
    // omits them from JSON.stringify.
    // A long receipt's parts 2..N (`expense_receipt_parts`) follow the same
    // policy: never included in the query above, and stripped here should a
    // future include ever pull them in. Restore never writes parts either.
    for (const exp of expenses) {
      (exp as { receiptParts?: unknown }).receiptParts = undefined;
      // A line's child link names a child that a non-owner's export does not carry.
      if (authorUserId) for (const item of exp.items ?? []) (item as { childId: string | null }).childId = null;
    }

    const entityCounts = {
      expenses: expenses.length,
      incomes: incomes.length,
      budgets: budgets.length,
      categories: categories.length,
      tags: tags.length,
      projects: projects.length,
      walletBalances: walletBalances.length,
      currencyExchanges: currencyExchanges.length,
      children: children.length,
    };

    const fileName = `backup_${accountId.slice(0, 8)}_${new Date().toISOString().split('T')[0]}.json`;

    // `version` and `data` live at the TOP level so restore (client + server)
    // can validate and read the file directly — no outer envelope.
    // A non-owner takes only the categories, tags and projects their own rows point at.
    const refs = authorUserId ? referencedIds(expenses, incomes, categories) : null;
    const backup = {
      version: BACKUP_VERSION,
      appVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      accountId,
      fileName,
      encrypted: account.encryptionEnabled,
      encryptionTier: account.encryptionTier,
      entityCounts,
      data: {
        expenses,
        incomes,
        budgets,
        categories: refs ? categories.filter((c) => refs.categories.has(c.id)) : categories,
        tags: refs ? tags.filter((t) => refs.tags.has(t.id)) : tags,
        projects: refs ? projects.filter((p) => refs.projects.has(p.id)) : projects,
        walletBalances,
        currencyExchanges,
        children,
      },
    };

    return backup;
  }

  async exportBackup(accountId: string, userId: string): Promise<{ jsonStr: string; fileName: string; backupId: string }> {
    const backup = await this.buildBackup(accountId);
    const { entityCounts, fileName } = backup;

    // Serialize ONCE. The controller streams this string straight to the
    // response body, so Nest never re-serializes the (potentially large)
    // object graph — this is what previously tripled peak memory and OOM-crashed
    // the API container.
    const jsonStr = JSON.stringify(backup);
    const fileSize = Buffer.byteLength(jsonStr, 'utf-8');

    if (fileSize > MAX_BACKUP_SIZE) {
      throw new BadRequestException(`Backup size (${Math.round(fileSize / 1024 / 1024)}MB) exceeds maximum of 50MB`);
    }

    // Record history
    const record = await this.prisma.backupHistory.create({
      data: {
        userId,
        accountId,
        version: BACKUP_VERSION,
        entityCounts,
        encrypted: backup.encrypted,
        encryptionKeyVersion: null,
        fileSize,
      },
    });

    return { jsonStr, fileName, backupId: record.id };
  }

  async restoreBackup(accountId: string, userId: string, dto: RestoreBackupDto) {
    let backup: any;
    try {
      backup = JSON.parse(dto.data);
    } catch {
      throw new BadRequestException('Invalid backup format: not valid JSON');
    }

    if (!backup.version || backup.version > BACKUP_VERSION) {
      throw new BadRequestException(`Unsupported backup version: ${backup.version}`);
    }

    if (!backup.data) {
      throw new BadRequestException('Invalid backup: missing data field');
    }

    const restoredCounts: Record<string, number> = {};
    const skippedCounts: Record<string, number> = {};
    const errors: string[] = [];

    // Everything runs in ONE interactive transaction: the whole restore either
    // applies completely or not at all. If any row fails, we throw RestoreAbort
    // to roll back — the account is left exactly as it was before the import.
    // Timeout is generous because a large restore is many sequential round-trips.
    try {
      await this.prisma.$transaction(
        async (tx) => {
          // Maps a backup category id to the category id it resolved to in THIS
          // account (an existing match or a freshly-created row). Restore never
          // reuses the source primary keys — they are global and collide when
          // importing into any account that already holds those rows — so
          // expense/income.categoryId references must be remapped through this.
          let categoryIdMap = new Map<string, string>();

          // Restore categories first (others may reference them)
          if (backup.data.categories?.length) {
            const { restored, skipped, errs, idMap } = await this.restoreCategories(tx, accountId, userId, backup.data.categories, dto.overwrite);
            categoryIdMap = idMap;
            restoredCounts.categories = restored;
            skippedCounts.categories = skipped;
            errors.push(...errs);
          }

          // Tags and projects get the same backup-id → this-account-id mapping as
          // categories, so the expense/income links below point at real rows.
          let tagIdMap = new Map<string, string>();
          let projectIdMap = new Map<string, string>();

          // Restore tags
          if (backup.data.tags?.length) {
            const { restored, skipped, errs, idMap } = await this.restoreTags(tx, accountId, backup.data.tags, dto.overwrite);
            tagIdMap = idMap;
            restoredCounts.tags = restored;
            skippedCounts.tags = skipped;
            errors.push(...errs);
          }

          // Restore projects
          if (backup.data.projects?.length) {
            const { restored, skipped, errs, idMap } = await this.restoreProjects(tx, accountId, backup.data.projects, dto.overwrite);
            projectIdMap = idMap;
            restoredCounts.projects = restored;
            skippedCounts.projects = skipped;
            errors.push(...errs);
          }

          // Restore children (child costs) — before expenses/incomes, which reference them.
          let childIdMap = new Map<string, string>();
          if (backup.data.children?.length) {
            const { restored, skipped, errs, idMap } = await this.restoreChildren(tx, accountId, backup.data.children, dto.overwrite);
            childIdMap = idMap;
            restoredCounts.children = restored;
            skippedCounts.children = skipped;
            errors.push(...errs);
          }

          // Restore budgets
          if (backup.data.budgets?.length) {
            const { restored, skipped, errs } = await this.restoreBudgets(tx, accountId, userId, backup.data.budgets, dto.overwrite);
            restoredCounts.budgets = restored;
            skippedCounts.budgets = skipped;
            errors.push(...errs);
          }

          // Restore wallet balances
          if (backup.data.walletBalances?.length) {
            const { restored, skipped, errs } = await this.restoreWalletBalances(tx, accountId, userId, backup.data.walletBalances, dto.overwrite);
            restoredCounts.walletBalances = restored;
            skippedCounts.walletBalances = skipped;
            errors.push(...errs);
          }

          const maps: RestoreIdMaps = { category: categoryIdMap, tag: tagIdMap, project: projectIdMap, child: childIdMap };

          // Restore expenses (with items, tags, splits, projects)
          if (backup.data.expenses?.length) {
            const { restored, skipped, errs } = await this.restoreExpenses(tx, accountId, userId, backup.data.expenses, dto.overwrite, maps);
            restoredCounts.expenses = restored;
            skippedCounts.expenses = skipped;
            errors.push(...errs);
          }

          // Restore incomes
          if (backup.data.incomes?.length) {
            const { restored, skipped, errs } = await this.restoreIncomes(tx, accountId, userId, backup.data.incomes, dto.overwrite, maps);
            restoredCounts.incomes = restored;
            skippedCounts.incomes = skipped;
            errors.push(...errs);
          }

          // Restore currency exchanges
          if (backup.data.currencyExchanges?.length) {
            const { restored, skipped, errs } = await this.restoreCurrencyExchanges(tx, accountId, userId, backup.data.currencyExchanges, dto.overwrite);
            restoredCounts.currencyExchanges = restored;
            skippedCounts.currencyExchanges = skipped;
            errors.push(...errs);
          }

          // Any per-row failure → roll the whole import back (no partial state).
          if (errors.length > 0) throw new RestoreAbort();
        },
        { timeout: 180_000, maxWait: 10_000 },
      );
    } catch (e) {
      if (e instanceof RestoreAbort) {
        // Transaction rolled back: nothing was written, so the counts are void.
        this.logger.warn(`Backup restore for account ${accountId} rolled back with ${errors.length} error(s)`);
        return { restoredCounts: {}, skippedCounts: {}, errors };
      }
      throw e;
    }

    return { restoredCounts, skippedCounts, errors };
  }

  async getHistory(accountId: string, userId: string) {
    const history = await this.prisma.backupHistory.findMany({
      where: { accountId, userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        version: true,
        entityCounts: true,
        encrypted: true,
        fileSize: true,
        createdAt: true,
      },
    });
    return history.map(h => ({ ...h, createdAt: h.createdAt.toISOString() }));
  }

  /** What the freshness reminder needs: the caller's last export of this account and how much is in it. */
  async getStatus(accountId: string, userId: string) {
    const [last, expenses, incomes, account] = await Promise.all([
      this.prisma.backupHistory.findFirst({
        where: { accountId, userId },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      this.prisma.expense.count({ where: { accountId, isDeleted: false, isPlanned: false } }),
      this.prisma.income.count({ where: { accountId, isDeleted: false } }),
      this.prisma.account.findUnique({ where: { id: accountId }, select: { encryptionTier: true } }),
    ]);
    return {
      lastBackupAt: last?.createdAt.toISOString() ?? null,
      transactionCount: expenses + incomes,
      encryptionTier: account?.encryptionTier ?? 0,
    };
  }

  /**
   * Takes back the record of an export whose file the user never saved. Limited to a fresh row of
   * the caller's own, so it cannot be used to wipe the history.
   */
  async discardRecord(accountId: string, userId: string, id: string) {
    await this.prisma.backupHistory.deleteMany({
      where: { id, accountId, userId, createdAt: { gte: new Date(Date.now() - DISCARD_WINDOW_MS) } },
    });
    return { success: true };
  }

  // Private helpers for restore

  private async restoreCategories(tx: Prisma.TransactionClient, accountId: string, userId: string, categories: any[], overwrite: boolean) {
    let restored = 0, skipped = 0;
    const errs: string[] = [];
    const idMap = new Map<string, string>();
    const createdIds = new Set<string>(); // backup ids that were freshly created (need a parentId pass)

    // Pass 1: match by (name, type) or create fresh. parentId is set in pass 2
    // once every category has a resolved target id.
    for (const cat of categories) {
      try {
        const existing = await tx.category.findFirst({
          where: { accountId, name: cat.name, type: cat.type },
        });
        if (existing) {
          idMap.set(cat.id, existing.id);
          if (!overwrite) { skipped++; continue; }
          await tx.category.update({
            where: { id: existing.id },
            data: { icon: cat.icon, color: cat.color, encryptedPayload: cat.encryptedPayload, encryptionKeyVersion: cat.encryptionKeyVersion },
          });
        } else {
          const created = await tx.category.create({
            // No `id` — let the DB generate one. Reusing the backup's global id
            // collides whenever that category still exists in another account.
            data: { accountId, userId, name: cat.name, icon: cat.icon, color: cat.color, type: cat.type, isSystem: false, isArchived: cat.isArchived === true, encryptedPayload: cat.encryptedPayload, encryptionKeyVersion: cat.encryptionKeyVersion },
          });
          idMap.set(cat.id, created.id);
          createdIds.add(cat.id);
        }
        restored++;
      } catch (e) { errs.push(`category ${cat.name}: ${e instanceof Error ? e.message : String(e)}`); }
    }

    // Pass 2: wire up parent links on the categories we created, remapping the
    // parent's backup id to its new id.
    for (const cat of categories) {
      if (!cat.parentId || !createdIds.has(cat.id)) continue;
      const targetId = idMap.get(cat.id);
      const newParentId = idMap.get(cat.parentId);
      if (!targetId || !newParentId) continue;
      try {
        await tx.category.update({ where: { id: targetId }, data: { parentId: newParentId } });
      } catch (e) { errs.push(`category parent ${cat.name}: ${e instanceof Error ? e.message : String(e)}`); }
    }

    return { restored, skipped, errs, idMap };
  }

  private async restoreTags(tx: Prisma.TransactionClient, accountId: string, tags: any[], overwrite: boolean) {
    let restored = 0, skipped = 0;
    const errs: string[] = [];
    const idMap = new Map<string, string>();
    for (const tag of tags) {
      try {
        const existing = await tx.tag.findFirst({ where: { accountId, name: tag.name } });
        if (existing) idMap.set(tag.id, existing.id);
        if (existing && !overwrite) { skipped++; continue; }
        if (existing && overwrite) {
          await tx.tag.update({ where: { id: existing.id }, data: { color: tag.color, icon: tag.icon, encryptedPayload: tag.encryptedPayload, encryptionKeyVersion: tag.encryptionKeyVersion } });
        } else {
          const created = await tx.tag.create({ data: { accountId, name: tag.name, color: tag.color, icon: tag.icon, usageCount: tag.usageCount || 0, encryptedPayload: tag.encryptedPayload, encryptionKeyVersion: tag.encryptionKeyVersion } });
          idMap.set(tag.id, created.id);
        }
        restored++;
      } catch (e) { errs.push(`tag ${tag.name}: ${e instanceof Error ? e.message : String(e)}`); }
    }
    return { restored, skipped, errs, idMap };
  }

  /**
   * Children match an existing child of the same name (the `(accountId, name)`
   * unique), like tags. A new row never reuses the backup's id; the device's
   * clientId is kept unless another child of this account already holds it.
   * Errors never quote the child's name — it is a minor's personal data.
   */
  private async restoreChildren(tx: Prisma.TransactionClient, accountId: string, children: any[], overwrite: boolean) {
    let restored = 0, skipped = 0;
    const errs: string[] = [];
    const idMap = new Map<string, string>();
    for (const ch of children) {
      try {
        const existing = await tx.child.findFirst({ where: { accountId, name: ch.name } });
        if (existing) idMap.set(ch.id, existing.id);
        // A soft-deleted same-name child is revived (it holds the unique name), so
        // restored links never point at a deleted row.
        if (existing?.isDeleted && !overwrite) {
          await tx.child.update({ where: { id: existing.id }, data: { isDeleted: false, color: ch.color, archivedAt: ch.archivedAt ? new Date(ch.archivedAt) : null } });
          restored++;
          continue;
        }
        if (existing && !overwrite) { skipped++; continue; }
        const archivedAt = ch.archivedAt ? new Date(ch.archivedAt) : null;
        if (existing && overwrite) {
          await tx.child.update({ where: { id: existing.id }, data: { color: ch.color, archivedAt, isDeleted: false, encryptedPayload: ch.encryptedPayload, encryptionKeyVersion: ch.encryptionKeyVersion } });
        } else {
          const clientTaken = ch.clientId ? await tx.child.findFirst({ where: { accountId, clientId: ch.clientId } }) : null;
          const created = await tx.child.create({ data: { accountId, name: ch.name, color: ch.color, archivedAt, clientId: clientTaken ? null : (ch.clientId ?? null), encryptedPayload: ch.encryptedPayload, encryptionKeyVersion: ch.encryptionKeyVersion } });
          idMap.set(ch.id, created.id);
        }
        restored++;
      } catch (e) { errs.push(`child ${ch.id}: ${e instanceof Error ? e.message : String(e)}`); }
    }
    return { restored, skipped, errs, idMap };
  }

  private async restoreProjects(tx: Prisma.TransactionClient, accountId: string, projects: any[], overwrite: boolean) {
    let restored = 0, skipped = 0;
    const errs: string[] = [];
    const idMap = new Map<string, string>();
    for (const proj of projects) {
      try {
        const existing = await tx.project.findFirst({ where: { accountId, clientId: proj.clientId } });
        if (existing) idMap.set(proj.id, existing.id);
        if (existing && !overwrite) { skipped++; continue; }
        if (existing && overwrite) {
          await tx.project.update({ where: { id: existing.id }, data: { name: proj.name, description: proj.description, color: proj.color, icon: proj.icon, startDate: proj.startDate, endDate: proj.endDate, budget: proj.budget, currencyCode: proj.currencyCode, isArchived: proj.isArchived, encryptedPayload: proj.encryptedPayload, encryptionKeyVersion: proj.encryptionKeyVersion } });
        } else {
          const created = await tx.project.create({ data: { accountId, clientId: proj.clientId, name: proj.name, description: proj.description, color: proj.color, icon: proj.icon, startDate: proj.startDate, endDate: proj.endDate, budget: proj.budget, currencyCode: proj.currencyCode, isArchived: proj.isArchived || false, encryptedPayload: proj.encryptedPayload, encryptionKeyVersion: proj.encryptionKeyVersion } });
          idMap.set(proj.id, created.id);
        }
        restored++;
      } catch (e) { errs.push(`project ${proj.name}: ${e instanceof Error ? e.message : String(e)}`); }
    }
    return { restored, skipped, errs, idMap };
  }

  private async restoreBudgets(tx: Prisma.TransactionClient, accountId: string, userId: string, budgets: any[], overwrite: boolean) {
    let restored = 0, skipped = 0;
    const errs: string[] = [];
    for (const b of budgets) {
      try {
        const existing = await tx.budget.findFirst({ where: { accountId, clientId: b.clientId } });
        if (existing && !overwrite) { skipped++; continue; }
        if (existing && overwrite) {
          await tx.budget.update({ where: { id: existing.id }, data: { name: b.name, amount: b.amount, currencyCode: b.currencyCode, period: b.period, startDate: b.startDate, endDate: b.endDate, alertThreshold: b.alertThreshold, isActive: b.isActive, encryptedPayload: b.encryptedPayload, encryptionKeyVersion: b.encryptionKeyVersion } });
          await this.restorePeriodOverrides(tx, existing.id, b.periodOverrides);
        } else {
          const created = await tx.budget.create({ data: { accountId, userId, clientId: b.clientId, name: b.name, amount: b.amount, currencyCode: b.currencyCode || 'USD', period: b.period || 'monthly', startDate: b.startDate, alertThreshold: b.alertThreshold ?? 80, isActive: b.isActive ?? true, encryptedPayload: b.encryptedPayload, encryptionKeyVersion: b.encryptionKeyVersion } });
          await this.restorePeriodOverrides(tx, created.id, b.periodOverrides);
        }
        restored++;
      } catch (e) { errs.push(`budget ${b.name}: ${e instanceof Error ? e.message : String(e)}`); }
    }
    return { restored, skipped, errs };
  }

  private async restorePeriodOverrides(tx: Prisma.TransactionClient, budgetId: string, overrides: any[] | undefined) {
    for (const o of overrides ?? []) {
      const periodStart = new Date(o.periodStart);
      const data = { period: o.period, amount: o.amount, note: o.note ?? null };
      await tx.budgetPeriodOverride.upsert({
        where: { budgetId_periodStart: { budgetId, periodStart } },
        create: { budgetId, periodStart, ...data },
        update: data,
      });
    }
  }

  private async restoreWalletBalances(tx: Prisma.TransactionClient, accountId: string, userId: string, wallets: any[], overwrite: boolean) {
    let restored = 0, skipped = 0;
    const errs: string[] = [];
    for (const w of wallets) {
      try {
        const existing = await tx.walletBalance.findFirst({ where: { accountId, clientId: w.clientId } });
        if (existing && !overwrite) { skipped++; continue; }
        if (existing && overwrite) {
          await tx.walletBalance.update({ where: { id: existing.id }, data: { initialAmount: w.initialAmount, encryptedPayload: w.encryptedPayload, encryptionKeyVersion: w.encryptionKeyVersion } });
        } else {
          await tx.walletBalance.create({ data: { accountId, userId, clientId: w.clientId, currencyCode: w.currencyCode, initialAmount: w.initialAmount, encryptedPayload: w.encryptedPayload, encryptionKeyVersion: w.encryptionKeyVersion } });
        }
        restored++;
      } catch (e) { errs.push(`wallet ${w.currencyCode}: ${e instanceof Error ? e.message : String(e)}`); }
    }
    return { restored, skipped, errs };
  }

  private async restoreExpenses(tx: Prisma.TransactionClient, accountId: string, userId: string, expenses: any[], overwrite: boolean, maps: RestoreIdMaps) {
    let restored = 0, skipped = 0;
    const errs: string[] = [];
    for (const exp of expenses) {
      try {
        const existing = await tx.expense.findFirst({ where: { accountId, clientId: exp.clientId }, select: { id: true, isPrivate: true, userId: true } });
        // Somebody else's private row is not this backup's to overwrite or take over.
        if (existing && (!overwrite || (existing.isPrivate && existing.userId !== userId))) { skipped++; continue; }

        const data = {
          userId, accountId, clientId: exp.clientId,
          isPrivate: exp.isPrivate === true,
          privateUntil: exp.isPrivate === true && exp.privateUntil ? new Date(exp.privateUntil) : null,
          // Remap to this account's category id; null if the category wasn't restored.
          categoryId: remap(maps.category, exp.categoryId),
          amount: exp.amount, discountAmount: exp.discountAmount, depositAmount: exp.depositAmount, tipAmount: exp.tipAmount, paymentMethod: exp.paymentMethod, paymentCard: exp.paymentCard,
          currencyCode: exp.currencyCode || 'USD',
          description: exp.description, notes: exp.notes, merchant: exp.merchant,
          date: new Date(exp.date), time: exp.time,
          locationLat: exp.locationLat, locationLng: exp.locationLng, locationName: exp.locationName,
          receiptUrl: exp.receiptUrl, receiptFingerprint: exp.receiptFingerprint,
          isRecurring: exp.isRecurring || false, recurringId: exp.recurringId, recurringPeriod: exp.recurringPeriod,
          recurringEndsOn: exp.recurringEndsOn ? new Date(exp.recurringEndsOn) : null,
          // ABA-660 review M2: 'group' is reserved for the budget mirror's own rows and a restored flag has no
          // link behind it, so neither survives a restore (a forged backup could hide spend otherwise).
          source: !exp.source || exp.source === 'group' ? 'manual' : exp.source,
          externalRef: await this.freeExternalRef(tx, 'expense', accountId, exp.externalRef, exp.clientId),
          isDebt: exp.isDebt || false, isDebtRepayment: exp.isDebtRepayment || false,
          debtContactName: exp.debtContactName, debtDueDate: exp.debtDueDate ? new Date(exp.debtDueDate) : null,
          isPlanned: exp.isPlanned || false, isSplitReceivable: false,
          encryptedPayload: exp.encryptedPayload, encryptionKeyVersion: exp.encryptionKeyVersion,
          // Not carried across: the receipt image (stripped from the export), the
          // import batch, the trip payer and the linked debt income — each points
          // at a row of the source account.
        };

        let expenseId: string;
        if (existing && overwrite) {
          await tx.expense.update({ where: { id: existing.id }, data, select: { id: true } });
          expenseId = existing.id;
        } else {
          // No `id` — let the DB generate one (reusing the global backup id collides).
          expenseId = (await tx.expense.create({ data })).id;
        }
        await this.restoreExpenseChildren(tx, expenseId, exp, maps, !!existing);
        restored++;
      } catch (e) { errs.push(`expense ${exp.clientId}: ${e instanceof Error ? e.message : String(e)}`); }
    }
    return { restored, skipped, errs };
  }

  /**
   * Line items, category splits, tags, project and child links of one restored expense.
   * On overwrite the current ones are retired first, so the expense ends up with
   * exactly the backup's children rather than a union of both.
   */
  private async restoreExpenseChildren(tx: Prisma.TransactionClient, expenseId: string, exp: any, maps: RestoreIdMaps, replacing: boolean) {
    if (replacing) {
      await tx.expenseItem.updateMany({ where: { expenseId, isDeleted: false }, data: { isDeleted: true } });
      await tx.expenseCategorySplit.updateMany({ where: { expenseId, isDeleted: false }, data: { isDeleted: true } });
      await tx.expenseTag.updateMany({ where: { expenseId, isDeleted: false }, data: { isDeleted: true } });
      await tx.projectExpense.updateMany({ where: { expenseId, isDeleted: false }, data: { isDeleted: true } });
      await tx.expenseChild.updateMany({ where: { expenseId, isDeleted: false }, data: { isDeleted: true } });
    }
    const items = (exp.items ?? []) as any[];
    if (items.length) {
      await tx.expenseItem.createMany({
        data: items.map((it, i) => ({
          expenseId, description: it.description, canonicalName: it.canonicalName,
          categoryId: remap(maps.category, it.categoryId),
          childId: remap(maps.child, it.childId),
          quantity: it.quantity ?? 1, unitPrice: it.unitPrice ?? 0, totalPrice: it.totalPrice,
          lineDiscount: it.lineDiscount ?? 0, sortOrder: it.sortOrder ?? i,
          encryptedPayload: it.encryptedPayload, encryptionKeyVersion: it.encryptionKeyVersion,
        })),
      });
    }
    // A split needs a category; one whose category did not come across is dropped.
    const splits = ((exp.categorySplits ?? []) as any[])
      .map((sp) => ({ sp, categoryId: remap(maps.category, sp.categoryId) }))
      .filter((x): x is { sp: any; categoryId: string } => !!x.categoryId);
    if (splits.length) {
      await tx.expenseCategorySplit.createMany({
        data: splits.map(({ sp, categoryId }) => ({
          expenseId, categoryId, amount: sp.amount, percentage: sp.percentage, notes: sp.notes,
          encryptedPayload: sp.encryptedPayload, encryptionKeyVersion: sp.encryptionKeyVersion,
        })),
      });
    }
    for (const tagId of mappedIds(maps.tag, exp.expenseTags, 'tagId')) {
      await tx.expenseTag.upsert({
        where: { expenseId_tagId: { expenseId, tagId } },
        create: { expenseId, tagId },
        update: { isDeleted: false },
      });
    }
    for (const projectId of mappedIds(maps.project, exp.projectExpenses, 'projectId')) {
      await tx.projectExpense.upsert({
        where: { projectId_expenseId: { projectId, expenseId } },
        create: { projectId, expenseId },
        update: { isDeleted: false },
      });
    }
    // Whole-expense child links; one whose child did not come across is dropped.
    const seenChildren = new Set<string>();
    for (const link of (exp.expenseChildren ?? []) as any[]) {
      const childId = remap(maps.child, link?.childId);
      if (!childId || seenChildren.has(childId)) continue;
      seenChildren.add(childId);
      // `share` comes from a file: anything outside (0, 1] would overflow Decimal(5,4)
      // (or be meaningless) and abort the whole restore — skip that link instead.
      const share = Number(link.share ?? 1);
      if (!Number.isFinite(share) || share <= 0 || share > 1) continue;
      await tx.expenseChild.upsert({
        where: { expenseId_childId: { expenseId, childId } },
        create: { expenseId, childId, share },
        update: { share, isDeleted: false },
      });
    }
  }

  /**
   * `externalRef` is the bank-import dedup key, unique per account. Keep it so a
   * re-import of the same statement still dedups — unless another row in this
   * account already holds it: that row already is the imported transaction, and
   * a duplicate key would fail the whole restore.
   */
  private async freeExternalRef(tx: Prisma.TransactionClient, kind: 'expense' | 'income', accountId: string, externalRef: string | null | undefined, clientId: string) {
    if (!externalRef) return null;
    const where = { accountId, externalRef, NOT: { clientId } };
    const taken = kind === 'expense'
      ? await runExternalRefLookup(() => tx.expense.findFirst({ where, select: { id: true } }))
      : await tx.income.findFirst({ where, select: { id: true } });
    return taken ? null : externalRef;
  }

  private async restoreIncomes(tx: Prisma.TransactionClient, accountId: string, userId: string, incomes: any[], overwrite: boolean, maps: RestoreIdMaps) {
    let restored = 0, skipped = 0;
    const errs: string[] = [];
    for (const inc of incomes) {
      try {
        const existing = await tx.income.findFirst({ where: { accountId, clientId: inc.clientId } });
        if (existing && !overwrite) { skipped++; continue; }

        const data = {
          userId, accountId, clientId: inc.clientId,
          categoryId: remap(maps.category, inc.categoryId),
          amount: inc.amount, currencyCode: inc.currencyCode || 'USD',
          description: inc.description, notes: inc.notes, date: new Date(inc.date),
          source: !inc.source || inc.source === 'group' ? 'manual' : inc.source,
          externalRef: await this.freeExternalRef(tx, 'income', accountId, inc.externalRef, inc.clientId),
          isDebt: inc.isDebt || false, isDebtRepayment: inc.isDebtRepayment || false,
          isSplitReceivable: false,
          debtContactName: inc.debtContactName, debtDueDate: inc.debtDueDate ? new Date(inc.debtDueDate) : null,
          childBenefitChildId: remap(maps.child, inc.childBenefitChildId),
          encryptedPayload: inc.encryptedPayload, encryptionKeyVersion: inc.encryptionKeyVersion,
        };

        let incomeId: string;
        if (existing && overwrite) {
          // The author never changes: attached documents are theirs alone.
          const { userId: _restorer, ...changes } = data;
          await tx.income.update({ where: { id: existing.id }, data: changes });
          incomeId = existing.id;
          await tx.incomeTag.updateMany({ where: { incomeId, isDeleted: false }, data: { isDeleted: true } });
          await tx.projectIncome.updateMany({ where: { incomeId, isDeleted: false }, data: { isDeleted: true } });
        } else {
          incomeId = (await tx.income.create({ data })).id;
        }
        for (const tagId of mappedIds(maps.tag, inc.incomeTags, 'tagId')) {
          await tx.incomeTag.upsert({
            where: { incomeId_tagId: { incomeId, tagId } },
            create: { incomeId, tagId },
            update: { isDeleted: false },
          });
        }
        for (const projectId of mappedIds(maps.project, inc.projectIncomes, 'projectId')) {
          await tx.projectIncome.upsert({
            where: { projectId_incomeId: { projectId, incomeId } },
            create: { projectId, incomeId },
            update: { isDeleted: false },
          });
        }
        restored++;
      } catch (e) { errs.push(`income ${inc.clientId}: ${e instanceof Error ? e.message : String(e)}`); }
    }
    return { restored, skipped, errs };
  }

  private async restoreCurrencyExchanges(tx: Prisma.TransactionClient, accountId: string, userId: string, exchanges: any[], overwrite: boolean) {
    let restored = 0, skipped = 0;
    const errs: string[] = [];
    for (const ex of exchanges) {
      try {
        const existing = await tx.currencyExchange.findFirst({ where: { accountId, clientId: ex.clientId } });
        if (existing && !overwrite) { skipped++; continue; }

        const data = {
          userId, accountId, clientId: ex.clientId,
          fromCurrency: ex.fromCurrency, toCurrency: ex.toCurrency,
          fromAmount: ex.fromAmount, toAmount: ex.toAmount, exchangeRate: ex.exchangeRate,
          date: new Date(ex.date), notes: ex.notes,
          encryptedPayload: ex.encryptedPayload, encryptionKeyVersion: ex.encryptionKeyVersion,
        };

        if (existing && overwrite) {
          await tx.currencyExchange.update({ where: { id: existing.id }, data });
        } else {
          await tx.currencyExchange.create({ data });
        }
        restored++;
      } catch (e) { errs.push(`exchange ${ex.clientId}: ${e instanceof Error ? e.message : String(e)}`); }
    }
    return { restored, skipped, errs };
  }
}
