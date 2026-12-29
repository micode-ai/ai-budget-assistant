import type { EncryptionTier, KeyWrappingMethod, PendingKeyGrant } from '../entities';

export interface SetupEncryptionDto {
  pbkdf2Salt: string;
  publicKeyX25519: string;
  publicKeyEd25519: string;
  wrappedPrivateKeyX25519: string;
  wrappedPrivateKeyEd25519: string;
}

export interface EncryptionProfileResponse {
  pbkdf2Salt: string;
  publicKeyX25519: string;
  publicKeyEd25519: string;
  wrappedPrivateKeyX25519: string;
  wrappedPrivateKeyEd25519: string;
  keyVersion: number;
  recoveryConfigured: boolean;
  /** False for a key issued before the whole of it was shown: it cannot restore access. */
  recoveryKeyUsable?: boolean;
}

export interface EnableAccountEncryptionDto {
  tier: 1 | 2;
  wrappedAccountKey: string;
}

export interface AccountEncryptionKeyResponse {
  wrappedAccountKey: string;
  wrappedBy: string;
  wrappingMethod: KeyWrappingMethod;
  keyVersion: number;
}

export interface GrantKeyDto {
  targetUserId: string;
  wrappedAccountKey: string;
  wrappingMethod: KeyWrappingMethod;
}

export type PendingKeyGrantsResponse = PendingKeyGrant[];

export interface RotateAccountKeyDto {
  wrappedKeys: Array<{
    userId: string;
    wrappedAccountKey: string;
  }>;
}

export interface SetupRecoveryDto {
  recoveryKeyPlaintext: string;
  wrappedMasterKeyByRecovery: string;
}

export interface RecoverEncryptionDto {
  recoveryKey: string;
}

export interface RecoverEncryptionResponse {
  wrappedMasterKeyByRecovery: string;
  pbkdf2Salt: string;
  publicKeyX25519: string;
  publicKeyEd25519: string;
  wrappedPrivateKeyX25519: string;
  wrappedPrivateKeyEd25519: string;
  /** The user's account keys sealed by the old master key. */
  accountKeys: Array<{ accountId: string; wrappedAccountKey: string }>;
}

export interface CompleteRecoveryDto extends SetupEncryptionDto, SetupRecoveryDto {
  accountKeys: Array<{ accountId: string; wrappedAccountKey: string }>;
}

export type MemberPublicKeyResponse = Array<{
  userId: string;
  publicKeyX25519: string;
}>;

export interface AccountEncryptionStatusResponse {
  encryptionEnabled: boolean;
  encryptionTier: EncryptionTier;
  keyVersion: number;
  keyRotationNeeded: boolean;
}
