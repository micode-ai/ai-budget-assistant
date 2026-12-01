import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { CacheService } from '../../../common/cache/cache.service';
import { SemanticNameMatcherService } from '../../ai/semantic-filter/semantic-name-matcher.service';
import type {
  AdhocMeasure,
  AdhocSubjectKind,
  Alt,
  ResolvedKind,
  ResolvedSubject,
  ResolveOptions,
  ResolveOutcome,
} from './adhoc-chart.types';

type NameLevel = Exclude<ResolvedKind, 'text'>;
const PRECEDENCE: NameLevel[] = ['project', 'category', 'tag', 'merchant'];
/** How long a topic → categories mapping is reused before the model is asked again. */
const SEMANTIC_CACHE_TTL_SEC = 600;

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
  private readonly logger = new Logger(ChartSubjectResolver.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly matcher: SemanticNameMatcherService,
  ) {}

  async resolve(
    accountId: string,
    measure: AdhocMeasure,
    subject: string | undefined,
    kind: AdhocSubjectKind,
    opts: ResolveOptions = {},
  ): Promise<ResolveOutcome> {
    const needle = normalizeName(subject ?? '');
    if (!needle) return { kind: 'none' };

    const text: ResolvedSubject = { kind: 'text', text: needle, name: (subject ?? '').trim() };
    if (kind === 'text') return text;

    const levels: NameLevel[] =
      kind === 'auto' ? PRECEDENCE : PRECEDENCE.filter((l) => l === kind);
    // One category read per resolve, shared by the literal level and the semantic step.
    let categoryRows: Promise<CategoryRow[]> | undefined;
    const categories = () => (categoryRows ??= this.loadCategories(accountId, measure));
    const matches: Partial<Record<NameLevel, LevelMatch>> = {};
    for (const level of levels) {
      // A merchant is an expense-only notion.
      if (level === 'merchant' && measure === 'income') continue;
      matches[level] = await this.matchLevel(level, accountId, needle, categories);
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
    if (kind === 'auto') {
      const semantic = await this.matchCategoriesSemantically(
        accountId,
        measure,
        needle,
        await categories(),
        opts,
      );
      if (semantic) return semantic;
    }
    return text;
  }

  /**
   * Last step before `text`: a topic word in another language than the category names
   * ("ремонт" vs "Zakupy budowlane") never matches literally, so a cheap model maps it to
   * the account's categories. Categories only — projects, tags and merchants are proper
   * names. Every matched category is unioned into one subject. The mapping (ids, `[]` for
   * "no match") is cached; the subject is always rebuilt from the current category list.
   */
  private async matchCategoriesSemantically(
    accountId: string,
    measure: AdhocMeasure,
    needle: string,
    rows: CategoryRow[],
    opts: ResolveOptions,
  ): Promise<ResolveOutcome | null> {
    if (!rows.length) return null;

    const key = `chart-subj:${accountId}:${measure}:${needle}`;
    let ids = await this.cache.get<string[]>(key);
    if (!Array.isArray(ids)) {
      // Only a real model call is metered; a cache hit or a literal match costs nothing here.
      if (opts.beforeModelCall && !(await opts.beforeModelCall())) return { kind: 'rate_limited' };
      let indices: number[] | null;
      try {
        indices = await this.matcher.match(
          rows.map((r) => r.name),
          needle,
        );
      } catch (err) {
        this.logger.warn(`semantic category match failed, falling back to text: ${err}`);
        return null;
      }
      // A failed call is not "no match": fall through to text for this request only.
      if (indices === null) return null;
      const pickedIds = new Set(
        indices.filter((i) => i >= 0 && i < rows.length).map((i) => rows[i].id),
      );
      // A picked child whose parent is picked too is already inside the parent's union.
      const picked = rows.filter(
        (r) => pickedIds.has(r.id) && !(r.parentId && pickedIds.has(r.parentId)),
      );
      // "Everything" is never an answer to a topic question: the union covering every
      // category (e.g. all top-level ones picked) of an account with >= 3 counts as no match.
      const all = rows.length >= 3 && this.unionIds(picked, rows).length === rows.length;
      ids = all ? [] : picked.map((r) => r.id);
      await this.cache.set(key, ids, SEMANTIC_CACHE_TTL_SEC);
    }

    const wanted = new Set(ids);
    const matched = rows.filter((r) => wanted.has(r.id));
    if (!matched.length) return null;
    return {
      kind: 'category',
      ids: this.unionIds(matched, rows),
      name: matched.map((m) => m.name).join(' + '),
      alternatives: [],
    };
  }

  /** Each matched category followed by its direct children, deduplicated. */
  private unionIds(matched: CategoryRow[], rows: CategoryRow[]): string[] {
    const union = new Set<string>();
    for (const m of matched) {
      union.add(m.id);
      for (const child of rows) if (child.parentId === m.id) union.add(child.id);
    }
    return [...union];
  }

  private loadCategories(accountId: string, measure: AdhocMeasure): Promise<CategoryRow[]> {
    return this.prisma.category.findMany({
      where: { accountId, isDeleted: false, type: measure },
      select: { id: true, name: true, parentId: true },
    });
  }

  private async matchLevel(
    level: NameLevel,
    accountId: string,
    needle: string,
    categories: () => Promise<CategoryRow[]>,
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
        const rows = await categories();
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
