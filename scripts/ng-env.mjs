// Runs `ng` with the public values from .env (or the host's environment) compiled in.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

const key = process.env.SUPABASE_ANON_KEY?.trim() ?? '';
const claims = Buffer.from(key.split('.')[1] ?? '', 'base64url').toString();
if (key.startsWith('sb_secret_') || claims.includes('service_role')) {
  console.error('SUPABASE_ANON_KEY holds a secret key. Use the public anon or publishable key.');
  process.exit(1);
}

const defines = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'API_BASE_URL'].flatMap((name) => {
  const value = process.env[name]?.trim();
  return value ? ['--define', `NG_ENV_${name}=${JSON.stringify(value)}`] : [];
});

spawn(
  process.execPath,
  ['node_modules/@angular/cli/bin/ng.js', ...process.argv.slice(2), ...defines],
  { stdio: 'inherit' },
).on('exit', (code) => process.exit(code ?? 1));
