export interface AuthUser {
  id: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  preferredLanguage: 'ms' | 'en' | 'zh';
  businessName: string | null;
  businessType: string | null;
  onboardingCompleted: boolean;
  onboardingStatus: 'completed' | 'skipped' | null;
  createdAt: string;
}

export interface AuthStatus {
  googleConfigured: boolean;
  databaseConfigured: boolean;
  databaseConnected: boolean;
  authAvailable: boolean;
}

/** Machine-readable auth error codes from the backend. */
export type AuthErrorCode =
  | 'AUTH_UNCONFIGURED'
  | 'DATABASE_UNAVAILABLE'
  | 'INVALID_GOOGLE_CREDENTIAL'
  | 'INVALID_LOGIN_CHALLENGE'
  | 'INVALID_SESSION'
  | 'SESSION_EXPIRED'
  | 'SESSION_REUSE_DETECTED'
  | 'UNAUTHORIZED'
  | 'ACCOUNT_DISABLED'
  | 'UNTRUSTED_ORIGIN'
  | 'RATE_LIMITED'
  | 'VALIDATION_ERROR'
  | 'AUTH_INTERNAL_ERROR';

export interface LoginChallenge {
  nonce: string;
  expiresIn: number;
}
