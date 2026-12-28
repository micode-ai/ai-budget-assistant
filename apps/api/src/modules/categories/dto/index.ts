import { IsString, IsOptional, IsIn, Allow } from 'class-validator';
import { EncryptedFieldsDto } from '../../../common/dto/encrypted-fields.dto';

export class CreateCategoryDto extends EncryptedFieldsDto {
  @IsString()
  name: string;

  @IsString()
  @IsIn(['expense', 'income'])
  type: string;

  @IsOptional()
  @IsString()
  clientId?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  parentId?: string;

  // Server-owned: accepted so the global whitelist pipe does not 400 a client
  // that echoes a category back, then ignored by CategoriesService.
  @IsOptional()
  @Allow()
  systemKey?: string | null;

  @IsOptional()
  @Allow()
  nameCustomized?: boolean;
}

export class UpdateCategoryDto extends EncryptedFieldsDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  @IsIn(['expense', 'income'])
  type?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  parentId?: string | null;

  // Server-owned: accepted so the global whitelist pipe does not 400 a client
  // that echoes a category back, then ignored by CategoriesService.
  @IsOptional()
  @Allow()
  systemKey?: string | null;

  @IsOptional()
  @Allow()
  nameCustomized?: boolean;

  // Ignored: changed only through POST :id/archive and :id/restore.
  @IsOptional()
  @Allow()
  isArchived?: boolean;

  @IsOptional()
  @IsString()
  @IsIn(['TOTAL', 'CP01', 'CP02', 'CP03', 'CP04', 'CP05', 'CP06', 'CP07', 'CP08', 'CP09', 'CP10', 'CP11', 'CP12', 'CP13'])
  coicopDivision?: string;

  /** Needs-vs-wants label; null resets to the seeded default / parent. */
  @IsOptional()
  @IsIn(['essential', 'flexible', null])
  spendingNature?: 'essential' | 'flexible' | null;
}

export class MergeCategoryDto {
  /** Server id or mobile clientId of the category that receives the records. */
  @IsString()
  targetId: string;
}
