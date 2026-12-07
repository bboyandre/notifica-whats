import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup.js';

const email = `e2e-${Date.now()}@example.com`;
const senha = 'senha-de-teste-123';

describe('Autenticação (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const http = () => request(app.getHttpServer());
  const login = (body: object) => http().post('/auth/login').send(body);
  const sessionCookie = async () => {
    const response = await login({ email, senha }).expect(204);
    return response.get('Set-Cookie')![0];
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.user.create({
      data: { email, senhaHash: await hashPassword(senha) },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('health é público', () => http().get('/health').expect(200));

  it('rota protegida exige sessão', () => http().get('/auth/me').expect(401));

  it('rejeita token adulterado', () =>
    http().get('/auth/me').set('Cookie', 'token=abc.def.ghi').expect(401));

  it('rejeita corpo inválido', () => login({ email: 'x' }).expect(400));

  it('rejeita senha errada e e-mail inexistente', async () => {
    await login({ email, senha: 'errada' }).expect(401);
    await login({ email: 'ninguem@example.com', senha }).expect(401);
  });

  it('login grava cookie httpOnly que dá acesso', async () => {
    const cookie = await sessionCookie();
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    const me = await http().get('/auth/me').set('Cookie', cookie).expect(200);
    expect(me.body).toEqual({ id: expect.any(Number), email });
  });

  it('logout limpa o cookie', async () => {
    const response = await http().post('/auth/logout').expect(204);
    expect(response.get('Set-Cookie')![0]).toMatch(/^token=;/);
  });

  it('usuário desativado perde o acesso na hora', async () => {
    const cookie = await sessionCookie();
    await prisma.user.update({ where: { email }, data: { ativo: false } });
    await http().get('/auth/me').set('Cookie', cookie).expect(401);
    await login({ email, senha }).expect(401);
  });
});
