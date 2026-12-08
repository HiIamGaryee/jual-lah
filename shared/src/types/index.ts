/**
 * API response envelope used by every Jual Lah! REST endpoint.
 *
 * `success` gates the entire payload; `data` is only meaningful when true,
 * and `message` carries a human-readable explanation in either case.
 */
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
}

/** Concrete shape returned by GET /api/health. */
export interface HealthData {
  service: string;
  status: 'healthy' | 'unhealthy';
  database: DatabaseStatus;
  timestamp: string;
}

/** Concrete shape returned by GET /api/ready. */
export interface ReadinessData {
  service: string;
  status: 'ready' | 'unavailable';
  dependencies: ReadonlyArray<DependencyCheck>;
  timestamp: string;
}

export type DatabaseStatus = 'connected' | 'disconnected' | 'connecting' | 'unconfigured';

export interface DependencyCheck {
  name: string;
  ready: boolean;
  /** Present only when the dependency is not ready, explains why. */
  detail?: string;
}

/**
 * Money is stored and computed as integer sen (1 RM = 100 sen) to avoid
 * floating-point drift. Values are only converted to RM at display time.
 */
export interface MoneySen {
  amountSen: number;
  currency: 'MYR';
}

export type Locale = 'ms' | 'en' | 'zh';
