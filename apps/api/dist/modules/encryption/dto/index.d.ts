export declare class SetupEncryptionDto {
    pbkdf2Salt: string;
    publicKeyX25519: string;
    publicKeyEd25519: string;
    wrappedPrivateKeyX25519: string;
    wrappedPrivateKeyEd25519: string;
}
export declare class EnableAccountEncryptionDto {
    tier: number;
    wrappedAccountKey: string;
}
export declare class GrantKeyDto {
    targetUserId: string;
    wrappedAccountKey: string;
    wrappingMethod: string;
}
declare class RotatedKeyEntry {
    userId: string;
    wrappedAccountKey: string;
}
export declare class RotateAccountKeyDto {
    wrappedKeys: RotatedKeyEntry[];
}
export declare class SetupRecoveryDto {
    recoveryKeyPlaintext: string;
    wrappedMasterKeyByRecovery: string;
}
export declare class RecoverEncryptionDto {
    email: string;
    recoveryKey: string;
}
export {};
