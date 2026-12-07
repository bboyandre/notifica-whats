// Cria um admin, ou redefine a senha se o e-mail já existir.
// Uso: npm run admin:create
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { emailSchema } from '../auth/auth.schema.js';
import { hashPassword } from '../auth/password.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MIN_PASSWORD = 10;

async function ask(question: string, hidden = false): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _encoding, callback) {
      if (!muted) process.stdout.write(chunk);
      callback();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const answer = rl.question(question);
  muted = hidden;
  const value = await answer;
  rl.close();
  if (hidden) process.stdout.write('\n');
  return value;
}

const email = emailSchema.parse(
  process.env.ADMIN_EMAIL ?? (await ask('E-mail: ')),
);
const senha = process.env.ADMIN_PASSWORD ?? (await ask('Senha: ', true));
if (senha.length < MIN_PASSWORD) {
  console.error(`A senha precisa de ao menos ${MIN_PASSWORD} caracteres.`);
  process.exit(1);
}

const prisma = new PrismaService();
const senhaHash = await hashPassword(senha);
await prisma.user.upsert({
  where: { email },
  create: { email, senhaHash },
  update: { senhaHash, ativo: true },
});
await prisma.$disconnect();
console.log(`Admin ${email} pronto.`);
