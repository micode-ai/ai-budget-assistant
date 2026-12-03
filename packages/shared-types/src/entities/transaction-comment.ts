export type CommentEntityType = 'expense' | 'income';

export interface TransactionComment {
  id: string;
  entityType: CommentEntityType;
  /** Server PK of the expense/income. */
  entityId: string;
  authorUserId: string;
  authorName: string | null;
  body: string;
  createdAt: string;
}
