import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The chart spec only — never amounts or rows. The server re-resolves the data itself, so a client
 * cannot make it render numbers it did not compute.
 */
export class AdhocChartSpecDto {
  @IsIn(['expense', 'income'])
  measure!: 'expense' | 'income';

  @IsOptional()
  @IsString()
  @MaxLength(80)
  subject?: string;

  @IsIn(['auto', 'project', 'category', 'tag', 'merchant', 'text'])
  subjectKind!: 'auto' | 'project' | 'category' | 'tag' | 'merchant' | 'text';

  @IsIn(['category', 'subcategory', 'merchant', 'day', 'week', 'month'])
  groupBy!: 'category' | 'subcategory' | 'merchant' | 'day' | 'week' | 'month';

  @IsIn(['pie', 'bar', 'line'])
  form!: 'pie' | 'bar' | 'line';

  @IsIn(['this_week', 'this_month', 'last_month', 'last_3_months', 'this_year', 'all_time', 'custom'])
  period!:
    | 'this_week'
    | 'this_month'
    | 'last_month'
    | 'last_3_months'
    | 'this_year'
    | 'all_time'
    | 'custom';

  @IsOptional()
  @Matches(DATE_RE)
  startDate?: string;

  @IsOptional()
  @Matches(DATE_RE)
  endDate?: string;
}
