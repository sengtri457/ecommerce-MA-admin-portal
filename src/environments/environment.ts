import { AppEnvironment, envValues } from './environment.model';

export const environment: AppEnvironment = {
  production: true,
  useMockData: false,
  apiBaseUrl: envValues.apiBaseUrl ?? 'https://api.example.com/api/v1',
  supabaseUrl: envValues.supabaseUrl ?? 'https://placeholder-project.supabase.co',
  supabaseAnonKey: envValues.supabaseAnonKey ?? 'placeholder-anon-key',
  mapboxToken: 'placeholder-mapbox-token',
};
