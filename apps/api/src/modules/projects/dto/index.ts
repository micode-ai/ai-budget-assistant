import { IsString, IsOptional, IsUUID, IsNumber, MaxLength, Matches, IsDateString, IsBoolean } from 'class-validator';
import { EncryptedFieldsDto } from '../../../common/dto/encrypted-fields.dto';

export class CreateProjectDto extends EncryptedFieldsDto {
  @IsUUID()
  localId: string;

  @IsString()
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  icon?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsNumber()
  budget?: number;

  @IsOptional()
  @IsString()
  currencyCode?: string;
}

export class UpdateProjectDto extends EncryptedFieldsDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  icon?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsNumber()
  budget?: number;

  @IsOptional()
  @IsString()
  currencyCode?: string;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;
}

export class AddProjectExpenseDto {
  @IsUUID()
  expenseId: string;
}

export class AddProjectIncomeDto {
  @IsUUID()
  incomeId: string;
}
