import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** URL de um banco separado (`<nome>_test`), para não tocar nos dados reais. */
export function urlDeTeste() {
  const envFile = join(import.meta.dirname, '../../../.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const url = new URL(process.env.DATABASE_URL!);
  if (!url.pathname.endsWith('_test')) url.pathname += '_test';
  return url.toString();
}
