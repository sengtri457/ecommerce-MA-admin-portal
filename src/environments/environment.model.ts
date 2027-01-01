export interface AppEnvironment {
  readonly production: boolean;
  readonly useMockData: boolean;
  readonly apiBaseUrl: string;
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
  readonly mapboxToken: string;
}

// Compiled in by scripts/ng-env.mjs. Undefined when `ng` runs directly, for example in tests.
declare const NG_ENV_SUPABASE_URL: string | undefined;
declare const NG_ENV_SUPABASE_ANON_KEY: string | undefined;
declare const NG_ENV_API_BASE_URL: string | undefined;

export const envValues = {
  supabaseUrl: typeof NG_ENV_SUPABASE_URL === 'undefined' ? undefined : NG_ENV_SUPABASE_URL,
  supabaseAnonKey:
    typeof NG_ENV_SUPABASE_ANON_KEY === 'undefined' ? undefined : NG_ENV_SUPABASE_ANON_KEY,
  apiBaseUrl: typeof NG_ENV_API_BASE_URL === 'undefined' ? undefined : NG_ENV_API_BASE_URL,
};
