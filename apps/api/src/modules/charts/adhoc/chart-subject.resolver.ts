import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type {
  AdhocMeasure,
  AdhocSubjectKind,
  Alt,
  ResolvedKind,
  ResolvedSubject,
} from './adhoc-chart.types';

type NameLevel = Exclude<ResolvedKind, 'text'>;
const PRECEDENCE: NameLevel[] = ['project', 'category', 'tag', 'merchant'];

interface Named {
  id: string;
  name: string;
}
interface CategoryRow extends Named {
  parentId: string | null;
}
interface MerchantRow {
  merchant: string;
  count: number;
}

type LevelMatch =
  | { status: 'none' }
  | { status: 'ambiguous'; names: string[] }
  | { status: 'found'; resolved: Exclude<ResolvedSubject, { kind: 'none' | 'text' | 'ambiguous' }> };

/** Lowercase, trim, strip emoji/symbols, collapse whitespace. */
export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/\p{Extended_Pictographic}|\p{S}|\u200d|\ufe0f/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Exact matches win; otherwise every substring match. */
function pickMatches<T>(rows: T[], nameOf: (r: T) => string, needle: string): T[] {
  const exact = rows.filter((r) => normalizeName(nameOf(r)) === needle);
  if (exact.length) return exact;
  return rows.filter((r) => normalizeName(nameOf(r)).includes(needle));
}

@Injectable()
export class ChartSubjectResolver {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(
    accountId: string,
    measure: AdhocMeasure,
    subject: string | undefined,
    kind: AdhocSubjectKind,
  ): Promise<ResolvedSubject> {
    const needle = normalizeName(subject ?? '');
    if (!needle) return { kind: 'none' };

    const text: ResolvedSubject = { kind: 'text', text: needle, name: (subject ?? '').trim() };
    if (kind === 'text') return text;

    const levels: NameLevel[] =
      kind === 'auto' ? PRECEDENCE : PRECEDENCE.filter((l) => l === kind);
    const matches: Partial<Record<NameLevel, LevelMatch>> = {};
    for (const level of levels) {
      // A merchant is an expense-only notion.
      if (level === 'merchant' && measure === 'income') continue;
      matches[level] = await this.matchLevel(level, accountId, measure, needle);
    }

    for (let i = 0; i < levels.length; i++) {
      const m = matches[levels[i]];
      if (!m || m.status === 'none') continue;
      if (m.status === 'ambiguous') return { kind: 'ambiguous', names: m.names };
      const alternatives: Alt[] = [];
      for (const lower of levels.slice(i + 1)) {
        const alt = matches[lower];
        if (alt?.status === 'found') {
          alternatives.push({ kind: lower, name: alt.resolved.name });
        } else if (alt?.status === 'ambiguous') {
          alternatives.push({ kind: lower, name: alt.names[0] });
        }
      }
      return { ...m.resolved, alternatives };
    }
    return text;
  }

  private async matchLevel(
    level: NameLevel,
    accountId: string,
    measure: AdhocMeasure,
    needle: string,
  ): Promise<LevelMatch> {
    switch (level) {
      case 'project': {
        const rows: Named[] = await this.prisma.project.findMany({
          where: { accountId, isDeleted: false },
          select: { id: true, name: true },
        });
        return this.single('project', rows, needle);
      }
      case 'tag': {
        const rows: Named[] = await this.prisma.tag.findMany({
          where: { accountId, isDeleted: false },
          select: { id: true, name: true },
        });
        return this.single('tag', rows, needle);
      }
      case 'category': {
        const rows: CategoryRow[] = await this.prisma.category.findMany({
          where: { accountId, isDeleted: false, type: measure },
          select: { id: true, name: true, parentId: true },
        });
        const hits = pickMatches(rows, (r) => r.name, needle);
        if (!hits.length) return { status: 'none' };
        if (hits.length > 1) return { status: 'ambiguous', names: hits.map((h) => h.name) };
        const hit = hits[0];
        const children = rows.filter((r) => r.parentId === hit.id).map((r) => r.id);
        return {
          status: 'found',
          resolved: { kind: 'category', ids: [hit.id, ...children], name: hit.name, alternatives: [] },
        };
      }
      case 'merchant':
        return this.matchMerchant(accountId, needle);
    }
  }

  private single(kind: 'project' | 'tag', rows: Named[], needle: string): LevelMatch {
    const hits = pickMatches(rows, (r) => r.name, needle);
    if (!hits.length) return { status: 'none' };
    if (hits.length > 1) return { status: 'ambiguous', names: hits.map((h) => h.name) };
    return {
      status: 'found',
      resolved: { kind, id: hits[0].id, name: hits[0].name, alternatives: [] },
    };
  }

  private async matchMerchant(accountId: string, needle: string): Promise<LevelMatch> {
    const groups = await this.prisma.expense.groupBy({
      by: ['merchant'],
      where: { accountId, isDeleted: false, merchant: { not: null } },
      _count: true,
      orderBy: { _count: { merchant: 'desc' } },
      take: 2000,
    });
    const rows: MerchantRow[] = groups
      .filter((g) => g.merchant !== null)
      .map((g) => ({ merchant: g.merchant as string, count: g._count as number }));
    // Every spelling of one merchant is one subject, so no ambiguity here.
    const hits = rows.filter((r) => normalizeName(r.merchant).includes(needle));
    if (!hits.length) return { status: 'none' };
    const best = hits.reduce((a, b) => (b.count > a.count ? b : a));
    return {
      status: 'found',
      resolved: {
        kind: 'merchant',
        keys: [...new Set(hits.map((h) => h.merchant.trim().toLowerCase()))],
        spellings: hits.map((h) => h.merchant),
        name: best.merchant.trim(),
        alternatives: [],
      },
    };
  }
}
