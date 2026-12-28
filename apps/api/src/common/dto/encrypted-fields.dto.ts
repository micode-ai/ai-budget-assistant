import { IsInt, IsOptional, IsString } from 'class-validator';

/** The ciphertext pair an E2EE client attaches to a write. The server stores it and never reads the values. */
export class EncryptedFieldsDto {
  @IsOptional()
  @IsString()
  encryptedPayload?: string;

  @IsOptional()
  @IsInt()
  encryptionKeyVersion?: number;
}
