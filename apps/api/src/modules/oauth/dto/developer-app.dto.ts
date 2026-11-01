import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  MaxLength,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { isAllowedRedirectUri } from '../redirect-uri.util';

@ValidatorConstraint({ name: 'allowedRedirectUris', async: false })
class AllowedRedirectUris implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return Array.isArray(value) && value.every((v) => typeof v === 'string' && isAllowedRedirectUri(v));
  }
  defaultMessage(): string {
    return 'each redirect URI must be https:// (or http://localhost / http://127.0.0.1) without a fragment';
  }
}

const HTTPS_URL = { require_protocol: true, protocols: ['https'] };

export class CreateDeveloperAppDto {
  @IsString()
  @Length(1, 60)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsUrl(HTTPS_URL)
  logoUrl?: string;

  @IsUrl(HTTPS_URL)
  homepageUrl!: string;

  @IsOptional()
  @IsUrl(HTTPS_URL)
  privacyPolicyUrl?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @Validate(AllowedRedirectUris)
  redirectUris!: string[];

  /** Confidential clients get a client secret; public clients (SPAs, native) rely on PKCE alone. Default true. */
  @IsOptional()
  @IsBoolean()
  isConfidential?: boolean;
}

export class UpdateDeveloperAppDto {
  @IsOptional()
  @IsString()
  @Length(1, 60)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsUrl(HTTPS_URL)
  logoUrl?: string;

  @IsOptional()
  @IsUrl(HTTPS_URL)
  homepageUrl?: string;

  @IsOptional()
  @IsUrl(HTTPS_URL)
  privacyPolicyUrl?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @Validate(AllowedRedirectUris)
  redirectUris?: string[];
}
