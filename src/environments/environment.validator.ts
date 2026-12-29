import { AppEnvironment } from './environment.model';

export interface EnvironmentValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

const PLACEHOLDER_PATTERNS = [
  /placeholder-/i,
  /your-project-ref/i,
  /your-anon-key/i,
  /api\.example\.com/i,
  /example\.com/i,
];

const PRIVATE_SECRET_PATTERNS = [
  /service_role/i,
  /sb_secret_/i,
  /postgres(ql)?:\/\//i,
];

function hasPlaceholderValue(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return true;
  }
  return PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function isValidUrlOrRelativePath(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith('/')) {
    return trimmed.length > 1;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isServiceRoleJwt(token: string): boolean {
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    return false;
  }
  try {
    if (typeof atob !== 'function') {
      return false;
    }
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decoded = atob(padded);
    const payload = JSON.parse(decoded) as Record<string, unknown>;
    return payload['role'] === 'service_role';
  } catch {
    return false;
  }
}

function containsPrivateKeyPattern(value: string): boolean {
  if (!value) {
    return false;
  }
  if (PRIVATE_SECRET_PATTERNS.some((pattern) => pattern.test(value))) {
    return true;
  }
  return isServiceRoleJwt(value);
}

/**
 * Validates Angular runtime environment configuration and enforces client-side secret hygiene.
 */
export function validateEnvironment(env: AppEnvironment): EnvironmentValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Always enforce zero private credentials in frontend environment config.
  const fieldsToScan: Array<[keyof AppEnvironment, string]> = [
    ['apiBaseUrl', env.apiBaseUrl],
    ['supabaseUrl', env.supabaseUrl],
    ['supabaseAnonKey', env.supabaseAnonKey],
    ['mapboxToken', env.mapboxToken],
  ];

  for (const [field, value] of fieldsToScan) {
    if (containsPrivateKeyPattern(value)) {
      errors.push(
        `Security violation: "${field}" appears to contain a private backend secret (e.g. service_role key or database URI). Remove it from frontend config immediately.`,
      );
    }
  }

  if (!isValidUrlOrRelativePath(env.apiBaseUrl)) {
    errors.push('Invalid "apiBaseUrl": expected an http(s) URL or relative path starting with "/".');
  }

  if (!env.useMockData) {
    if (hasPlaceholderValue(env.apiBaseUrl)) {
      warnings.push('"apiBaseUrl" is still set to a placeholder while useMockData is false.');
    }

    if (hasPlaceholderValue(env.supabaseUrl) || !isValidUrlOrRelativePath(env.supabaseUrl)) {
      warnings.push('"supabaseUrl" is missing or set to a placeholder while useMockData is false.');
    }

    if (hasPlaceholderValue(env.supabaseAnonKey)) {
      warnings.push('"supabaseAnonKey" is missing or set to a placeholder while useMockData is false.');
    }

    if (env.production) {
      if (/^http:\/\//i.test(env.apiBaseUrl.trim())) {
        warnings.push('Production "apiBaseUrl" uses non-HTTPS transport.');
      }
      if (/localhost|127\.0\.0\.1/i.test(env.apiBaseUrl)) {
        warnings.push('Production "apiBaseUrl" points to localhost.');
      }
    }
  }

  return {
    valid: errors.length === 0 && warnings.length === 0,
    errors,
    warnings,
  };
}

export function logEnvironmentValidation(env: AppEnvironment): EnvironmentValidationResult {
  const result = validateEnvironment(env);

  for (const err of result.errors) {
    console.error(`[Environment] ${err}`);
  }
  for (const warn of result.warnings) {
    console.warn(`[Environment] ${warn}`);
  }

  return result;
}
