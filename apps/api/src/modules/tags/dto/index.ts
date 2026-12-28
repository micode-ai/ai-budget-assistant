import { IsString, IsOptional, MaxLength, Matches } from 'class-validator';
import { EncryptedFieldsDto } from '../../../common/dto/encrypted-fields.dto';

export class CreateTagDto extends EncryptedFieldsDto {
  @IsString()
  @MaxLength(30)
  name: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  icon?: string;

  // The mobile client's local tag id, so the server can resolve client-supplied
  // tag ids back to its own PK (offline-first). See tags.service resolution.
  @IsOptional()
  @IsString()
  clientId?: string;
}

export class UpdateTagDto extends EncryptedFieldsDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  icon?: string;
}
