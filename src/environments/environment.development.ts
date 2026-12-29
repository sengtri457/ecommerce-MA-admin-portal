import { AppEnvironment } from './environment.model';

export const environment: AppEnvironment = {
  production: false,
  useMockData: true,
  apiBaseUrl: 'http://localhost:8080/api/v1',
  supabaseUrl: 'https://placeholder-project.supabase.co',
  supabaseAnonKey: 'placeholder-anon-key',
  mapboxToken: 'placeholder-mapbox-token',
};
