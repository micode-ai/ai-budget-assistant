/** `POST /auth/change-password`, for a signed-in user. */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  /** Authenticator or recovery code; required when two-factor sign-in is on. */
  code?: string;
}

/** Fresh pair for the calling device; every other session is revoked. */
export interface ChangePasswordResponse {
  accessToken: string;
  refreshToken: string;
}
