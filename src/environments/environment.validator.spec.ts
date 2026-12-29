import { describe, it, expect } from 'vitest';
import { AppEnvironment } from './environment.model';
import { validateEnvironment } from './environment.validator';

function makeJwtWithPayload(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

describe('validateEnvironment', () => {
  it('passes cleanly for a valid production live environment', () => {
    const env: AppEnvironment = {
      production: true,
      useMockData: false,
      apiBaseUrl: 'https://api.ma-atelier.com/api/v1',
      supabaseUrl: 'https://proj123456.supabase.co',
      supabaseAnonKey: makeJwtWithPayload({ role: 'anon', iss: 'supabase' }),
      mapboxToken: 'pk.test-public-mapbox-token',
    };

    const result = validateEnvironment(env);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it('allows placeholder values in mock mode with zero warnings or errors', () => {
    const env: AppEnvironment = {
      production: false,
      useMockData: true,
      apiBaseUrl: 'http://localhost:8080/api/v1',
      supabaseUrl: 'https://placeholder-project.supabase.co',
      supabaseAnonKey: 'placeholder-anon-key',
      mapboxToken: 'placeholder-mapbox-token',
    };

    const result = validateEnvironment(env);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it('warns when useMockData is false and placeholders or insecure production URLs are configured', () => {
    const env: AppEnvironment = {
      production: true,
      useMockData: false,
      apiBaseUrl: 'http://localhost:8080/api/v1',
      supabaseUrl: 'https://placeholder-project.supabase.co',
      supabaseAnonKey: 'placeholder-anon-key',
      mapboxToken: 'placeholder-mapbox-token',
    };

    const result = validateEnvironment(env);

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([]);
    expect(result.warnings.length).toBeGreaterThanOrEqual(4);
  });

  it('flags private backend secrets (service_role JWT, sb_secret_, postgres URI) as errors', () => {
    const envWithServiceRoleJwt: AppEnvironment = {
      production: false,
      useMockData: true,
      apiBaseUrl: 'http://localhost:8080/api/v1',
      supabaseUrl: 'https://proj123456.supabase.co',
      supabaseAnonKey: makeJwtWithPayload({ role: 'service_role', iss: 'supabase' }),
      mapboxToken: 'pk.public',
    };

    const jwtResult = validateEnvironment(envWithServiceRoleJwt);
    expect(jwtResult.valid).toBe(false);
    expect(jwtResult.errors.some((e) => e.includes('supabaseAnonKey'))).toBe(true);

    const envWithDbUri: AppEnvironment = {
      production: false,
      useMockData: true,
      apiBaseUrl: 'postgresql://user:pass@localhost:5432/db',
      supabaseUrl: 'https://proj123456.supabase.co',
      supabaseAnonKey: 'sb_secret_leaked',
      mapboxToken: 'pk.public',
    };

    const dbResult = validateEnvironment(envWithDbUri);
    expect(dbResult.valid).toBe(false);
    expect(dbResult.errors.length).toBeGreaterThanOrEqual(2);
  });
});
