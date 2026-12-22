/** `POST /auth/login` for an enrolled user: no tokens, only a short-lived challenge. */
export interface TwoFactorChallengeResponse {
  twoFactorRequired: true;
  challengeToken: string;
}

export interface TwoFactorStatusResponse {
  enabled: boolean;
  /** False when the server has no encryption key, so nobody can enrol. */
  available: boolean;
  /** Google-only accounts have no password step for a second factor to protect. */
  hasPassword: boolean;
  recoveryCodesLeft: number;
}

export interface TwoFactorSetupResponse {
  secret: string;
  otpauthUri: string;
}
