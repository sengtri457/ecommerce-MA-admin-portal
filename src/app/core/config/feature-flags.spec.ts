import { TestBed } from '@angular/core/testing';
import { describe, it, expect } from 'vitest';
import { DEFAULT_FEATURE_FLAGS, FEATURE_FLAGS } from './feature-flags';

describe('FEATURE_FLAGS', () => {
  it('defaults all unsupported backend capabilities to false independently of environment.useMockData', () => {
    const flags = TestBed.inject(FEATURE_FLAGS);

    expect(flags).toEqual(DEFAULT_FEATURE_FLAGS);
    expect(flags.couriersEnabled).toBe(false);
    expect(flags.dispatchMapEnabled).toBe(false);
    expect(flags.apiKeysEnabled).toBe(false);
    expect(flags.webhooksEnabled).toBe(false);
    expect(flags.reviewModerationEnabled).toBe(false);
  });
});
