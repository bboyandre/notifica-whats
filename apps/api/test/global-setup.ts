import { execSync } from 'node:child_process';
import { urlDeTeste } from './banco-de-teste.js';

export default function setup() {
  // `migrate deploy` também cria o banco se ele não existir.
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: urlDeTeste() },
    stdio: 'pipe',
  });
}
