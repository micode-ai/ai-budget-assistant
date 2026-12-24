import { IsBoolean, Matches, ValidateIf } from 'class-validator';
import type { UpdateDebtFollowUpDto as IUpdateDebtFollowUpDto } from '@budget/shared-types';

export class UpdateDebtFollowUpDto implements IUpdateDebtFollowUpDto {
  /** `YYYY-MM-DD`; null clears the snooze. */
  @ValidateIf((_, v) => v !== undefined && v !== null)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  snoozedUntil?: string | null;

  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  muted?: boolean;
}
