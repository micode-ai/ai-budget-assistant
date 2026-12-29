import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ITEM_PHOTO_MAX_BASE64_CHARS } from '../shopping-list-photo.util';

/** One rule for every way a link gets in (app, public API, MCP): the phone sends a stored link back through it. */
export const ITEM_LINK_URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true };

export class CreateListDto {
  @IsString() clientId: string;
  @IsString() @IsNotEmpty() name: string;
}
export class UpdateListDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsBoolean() isArchived?: boolean;
  @IsOptional() @IsInt() sortOrder?: number;
  // null clears the cap (IsOptional lets null through; undefined leaves it unchanged).
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9_999_999_999) budgetCap?: number | null;
}
export class CreateItemDto {
  @IsString() clientId: string;
  @IsOptional() @IsString() canonicalName?: string | null;
  @IsString() @IsNotEmpty() rawLabel: string;
  @IsOptional() @IsNumber() @Min(0.001) quantity?: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9_999_999_999) unitPrice?: number | null;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsUrl(ITEM_LINK_URL_OPTIONS) @MaxLength(2048) linkUrl?: string | null;
}
export class UpdateItemDto {
  @IsOptional() @IsBoolean() isChecked?: boolean;
  @IsOptional() @IsNumber() @Min(0.001) quantity?: number;
  // null clears the price (IsOptional lets null through; undefined leaves it unchanged).
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9_999_999_999) unitPrice?: number | null;
  @IsOptional() @IsString() rawLabel?: string;
  @IsOptional() @IsString() note?: string | null;
  // null clears the link.
  @IsOptional() @IsUrl(ITEM_LINK_URL_OPTIONS) @MaxLength(2048) linkUrl?: string | null;
  @IsOptional() @IsInt() sortOrder?: number;
}

export class UploadItemPhotoDto {
  @IsUUID() photoKey: string;
  @IsString() @IsNotEmpty() @MaxLength(ITEM_PHOTO_MAX_BASE64_CHARS) imageBase64: string;
}

// --- "my weekly staples" templates ---

export class CreateTemplateItemDto {
  @IsOptional() @IsString() canonicalName?: string | null;
  @IsString() @IsNotEmpty() @MaxLength(120) rawLabel: string;
}

export class CreateTemplateDto {
  @IsString() @IsNotEmpty() @MaxLength(60) name: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => CreateTemplateItemDto)
  items: CreateTemplateItemDto[];
}

export class UpdateTemplateDto {
  @IsString() @IsNotEmpty() @MaxLength(60) name: string;
}

export class PriceHintQueryDto {
  @IsString() @IsNotEmpty() @MaxLength(200) name: string;
}

export class ApplyTemplateDto {
  @IsString() @IsNotEmpty() listId: string;
}
