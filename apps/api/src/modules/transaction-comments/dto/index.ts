import { IsIn, IsString, Length } from 'class-validator';

export const COMMENT_ENTITY_TYPES = ['expense', 'income'] as const;
export type CommentEntityType = (typeof COMMENT_ENTITY_TYPES)[number];

export const COMMENT_MAX_LENGTH = 1000;

export class CreateTransactionCommentDto {
  @IsIn(COMMENT_ENTITY_TYPES)
  entityType: CommentEntityType;

  /** Server PK or clientId of the expense/income. */
  @IsString()
  @Length(1, 100)
  entityId: string;

  @IsString()
  @Length(1, COMMENT_MAX_LENGTH)
  body: string;
}
