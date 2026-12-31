import { InjectionToken } from '@angular/core';

/**
 * Explicit backend capability flags, strictly decoupled from `environment.useMockData`.
 * Every flag below defaults to `false` because the corresponding Spring Boot backend
 * module/controller does not exist yet (verified in Phase 0 / Section 5 of the roadmap).
 */
export interface FeatureFlags {
  readonly couriersEnabled: boolean;
  readonly dispatchMapEnabled: boolean;
  readonly apiKeysEnabled: boolean;
  readonly webhooksEnabled: boolean;
  readonly reviewModerationEnabled: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = Object.freeze({
  couriersEnabled: false,
  dispatchMapEnabled: false,
  apiKeysEnabled: false,
  webhooksEnabled: false,
  reviewModerationEnabled: false,
});

export const FEATURE_FLAGS = new InjectionToken<FeatureFlags>('FEATURE_FLAGS', {
  providedIn: 'root',
  factory: () => DEFAULT_FEATURE_FLAGS,
});
