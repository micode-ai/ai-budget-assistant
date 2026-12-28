import type { StoreApi } from 'zustand';
import type { User, Currency, SettleMethod, UserPaymentMethod } from '@budget/shared-types';

/**
 * The signed-in user as the app holds it: the shared `User` plus fields only the client keeps.
 *
 * `registeredAt` is the server's registration date (ISO), filled ONLY from `GET /users/me`
 * (`profileRegisteredAt` in `authRegisteredAt.ts`). It exists because `createdAt` on this object is
 * built on the device at sign-in (`new Date()`) and says nothing about the account's age. Absent
 * until a profile answer arrives; a reader must treat absent as unknown.
 */
export type ClientUser = User & { registeredAt?: string };

/**
 * Shared `AuthState` shape, split out so `authSessionActions.ts` and
 * `authRecoveryActions.ts` can import the type without a runtime circular
 * dependency on `authStore.ts` (which imports them for their action bodies).
 */
export interface AuthState {
  user: ClientUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  isLoading: boolean;
  error: string | null;
  hasSavedSession: boolean;

  // Actions
  initialize: () => Promise<void>;
  register: (email: string, password: string, name: string, currencyCode?: string, referralCode?: string, language?: string) => Promise<void>;
  /** Resolves to a challenge when the account needs a two-factor code. */
  login: (email: string, password: string) => Promise<{ challengeToken: string } | void>;
  loginTwoFactor: (challengeToken: string, code: string) => Promise<{ recoveryCodeUsed: boolean; recoveryCodesLeft: number }>;
  googleLogin: (idToken: string, language?: string) => Promise<void>;
  biometricLogin: () => Promise<void>;
  /** `sessionExpired`: forced by a dead session, not asked for by the user. */
  logout: (options?: { sessionExpired?: boolean }) => Promise<void>;
  updateUser: (updates: Partial<ClientUser>) => void;
  setCurrency: (currencyCode: Currency) => void;
  setPaymentInfo: (paymentMethod: SettleMethod | null, paymentHandle: string | null) => void;
  setPaymentMethods: (methods: UserPaymentMethod[]) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  clearError: () => void;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  verifyEmail: (email: string, code: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
}

export type AuthStoreSet = StoreApi<AuthState>['setState'];
export type AuthStoreGet = StoreApi<AuthState>['getState'];
