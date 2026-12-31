import { AppEnvironment } from './environment.model';

export const environment: AppEnvironment = {
  production: true,
  useMockData: false,
  apiBaseUrl: 'https://api.example.com/api/v1',
  supabaseUrl: 'https://placeholder-project.supabase.co',
  supabaseAnonKey: 'placeholder-anon-key',
  mapboxToken: 'placeholder-mapbox-token',
};
