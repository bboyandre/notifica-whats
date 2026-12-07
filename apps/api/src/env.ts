import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

// .env na raiz do monorepo; no Docker as variáveis vêm do compose.
const envFile = join(import.meta.dirname, '../../../.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32, 'use ao menos 32 caracteres'),
  // `false` só para testar o build de produção em HTTP local.
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  // Credenciais do WhatsApp pareado. No Docker, um volume.
  WHATSAPP_SESSION_DIR: z
    .string()
    .min(1)
    .default(join(import.meta.dirname, '../.whatsapp-session')),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(
    `Variáveis de ambiente inválidas:\n${z.prettifyError(parsed.error)}`,
  );
}

export const env = {
  ...parsed.data,
  COOKIE_SECURE: parsed.data.COOKIE_SECURE
    ? parsed.data.COOKIE_SECURE === 'true'
    : parsed.data.NODE_ENV === 'production',
};
