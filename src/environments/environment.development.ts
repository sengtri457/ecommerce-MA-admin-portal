import { AppEnvironment, envValues } from './environment.model';

export const environment: AppEnvironment = {
  production: false,
  useMockData: false,
  apiBaseUrl: envValues.apiBaseUrl ?? 'http://localhost:8080/api/v1',
  supabaseUrl: envValues.supabaseUrl ?? 'https://placeholder-project.supabase.co',
  supabaseAnonKey: envValues.supabaseAnonKey ?? 'placeholder-anon-key',
  mapboxToken: 'placeholder-mapbox-token',
};
