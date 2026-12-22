import type { CategoryType } from './primitives';

export type SpendingNature = 'essential' | 'flexible';

export interface Category {
  id: string;
  /** The device-generated id this row was created with (offline-first). */
  clientId?: string;
  userId?: string;
  accountId?: string;
  name: string;
  icon?: string;
  color?: string;
  type: CategoryType;
  isSystem: boolean;
  /** Catalog key; server-owned, absent on custom categories. */
  systemKey?: string | null;
  nameCustomized?: boolean;
  parentId?: string;
  /** Own needs-vs-wants label; null/absent = follow the seeded default or the parent. */
  spendingNature?: SpendingNature | null;
  /** Hidden from pickers and AI categorization; records keep it. */
  isArchived?: boolean;
  createdAt: Date;
  updatedAt: Date;
  isDeleted: boolean;
  syncVersion: number;
}
