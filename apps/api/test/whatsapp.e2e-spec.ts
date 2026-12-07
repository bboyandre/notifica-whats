import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup.js';
import {
  NumeroSemWhatsApp,
  WhatsAppIndisponivel,
  WhatsAppProvider,
} from '../src/whatsapp/whatsapp.provider.js';

const email = 'whatsapp@example.com';
const senha = 'senha-de-teste-123';

// Nenhum teste fala com o WhatsApp de verdade.
const whatsapp = {
  status: vi.fn(() => ({
    estado: 'desconectado',
    numero: null,
    qr: null,
    motivo: null,
  })),
  reconectar: vi.fn(),
  desparear: vi.fn(),
  enviar: vi.fn(),
};

describe('WhatsApp (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: ReturnType<typeof request.agent>;

  const testar = (telefone: string, mensagem = 'Olá') =>
    admin.post('/whatsapp/test').send({ telefone, mensagem });

  async function limpar() {
    await prisma.contato.deleteMany();
    await prisma.user.deleteMany({ where: { email } });
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(WhatsAppProvider)
      .useValue(whatsapp)
      .compile();
    app = module.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await limpar();
    await prisma.user.create({
      data: { email, senhaHash: await hashPassword(senha) },
    });
    admin = request.agent(app.getHttpServer());
    await admin.post('/auth/login').send({ email, senha }).expect(204);
  });

  beforeEach(() => vi.clearAllMocks());

  afterAll(async () => {
    await limpar();
    await app.close();
  });

  it('exige sessão em todas as rotas', async () => {
    const http = request(app.getHttpServer());
    await http.get('/whatsapp/status').expect(401);
    for (const rota of ['reconnect', 'logout', 'test']) {
      await http.post(`/whatsapp/${rota}`).expect(401);
    }
    expect(whatsapp.desparear).not.toHaveBeenCalled();
  });

  it('informa o status, reconecta e despareia', async () => {
    const { body } = await admin.get('/whatsapp/status').expect(200);
    expect(body.estado).toBe('desconectado');
    await admin.post('/whatsapp/reconnect').expect(204);
    await admin.post('/whatsapp/logout').expect(204);
    expect(whatsapp.reconectar).toHaveBeenCalled();
    expect(whatsapp.desparear).toHaveBeenCalled();
  });

  it('envia o teste com o telefone normalizado', async () => {
    await testar('(11) 98888-7777').expect(204);
    expect(whatsapp.enviar).toHaveBeenCalledWith('+5511988887777', 'Olá');
  });

  it('valida telefone e mensagem', async () => {
    await testar('123').expect(400);
    await testar('11988887777', '  ').expect(400);
    expect(whatsapp.enviar).not.toHaveBeenCalled();
  });

  it('não envia para contato inativo', async () => {
    await prisma.contato.create({
      data: {
        nome: 'Saiu',
        telefone: '+5511977776666',
        tipo: 'bolsista',
        ativo: false,
      },
    });
    await testar('11977776666').expect(400);
    expect(whatsapp.enviar).not.toHaveBeenCalled();
  });

  it('traduz as falhas do provedor', async () => {
    whatsapp.enviar.mockRejectedValueOnce(new WhatsAppIndisponivel());
    await testar('11988887777').expect(409);
    whatsapp.enviar.mockRejectedValueOnce(new NumeroSemWhatsApp());
    await testar('11988887777').expect(400);
  });
});
