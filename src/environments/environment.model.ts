export interface AppEnvironment {
  readonly production: boolean;
  readonly useMockData: boolean;
  readonly apiBaseUrl: string;
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
  readonly mapboxToken: string;
}
