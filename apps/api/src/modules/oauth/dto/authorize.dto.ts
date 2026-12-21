import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * The OAuth request parameters are deliberately loose here (optional strings): the authorize
 * service validates them itself so the consent SPA gets an RFC 6749 error code
 * (`invalid_request`, `invalid_client`, …) instead of a class-validator message list.
 * Max lengths only bound the input.
 */
export class AuthorizePreviewQueryDto {
  @IsOptional() @IsString() @MaxLength(128) client_id?: string;
  @IsOptional() @IsString() @MaxLength(2048) redirect_uri?: string;
  @IsOptional() @IsString() @MaxLength(512) scope?: string;
  @IsOptional() @IsString() @MaxLength(256) code_challenge?: string;
  @IsOptional() @IsString() @MaxLength(32) code_challenge_method?: string;
  @IsOptional() @IsString() @MaxLength(32) response_type?: string;
  /** Accepted (the SPA forwards the whole query) but unused by preview. */
  @IsOptional() @IsString() @MaxLength(2048) state?: string;
  /** RFC 8707 resource indicator; absent = the public API. Validated by the service (`invalid_target`). */
  @IsOptional() @IsString() @MaxLength(512) resource?: string;
}

export class AuthorizeApproveDto {
  @IsOptional() @IsString() @MaxLength(128) client_id?: string;
  @IsOptional() @IsString() @MaxLength(2048) redirect_uri?: string;
  @IsOptional() @IsString() @MaxLength(512) scope?: string;
  @IsOptional() @IsString() @MaxLength(2048) state?: string;
  @IsOptional() @IsString() @MaxLength(256) code_challenge?: string;
  @IsOptional() @IsString() @MaxLength(32) code_challenge_method?: string;
  /** RFC 8707 resource indicator; absent = the public API. Validated by the service (`invalid_target`). */
  @IsOptional() @IsString() @MaxLength(512) resource?: string;
  /** Phase 1 single-account form; `account_ids` wins when both are sent. */
  @IsOptional() @IsString() @MaxLength(64) account_id?: string;
  /** Required for `allow` (this or `account_id`); ignored for `deny`. */
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) @MaxLength(64, { each: true }) account_ids?: string[];
  /**
   * ABA-990: the consent page's "Allow changes" switch. Only an assistant-registered (`mcp_dcr`) client
   * reads it: anything but `true` grants it no `*:write` scope. Ignored for a manual client.
   */
  @IsOptional() @IsBoolean() allow_write?: boolean;
  @IsIn(['allow', 'deny']) decision!: 'allow' | 'deny';
}
