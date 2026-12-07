import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup.js';

const email = 'cadastros@example.com';
const senha = 'senha-de-teste-123';

describe('Cadastros (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: ReturnType<typeof request.agent>;

  async function limpar() {
    await prisma.periodo.deleteMany();
    await prisma.contato.deleteMany();
    await prisma.user.deleteMany({ where: { email } });
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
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

  afterAll(async () => {
    await limpar();
    await app.close();
  });

  it.each([
    '/contatos',
    '/periodos',
    '/periodos/1/templates',
    '/configuracoes',
  ])('%s exige sessão', (rota) =>
    request(app.getHttpServer()).get(rota).expect(401),
  );

  describe('contatos', () => {
    const maria = {
      nome: 'Maria',
      telefone: '(11) 99999-8888',
      tipo: 'bolsista',
    };
    let id: number;

    it('cria normalizando o telefone', async () => {
      const { body } = await admin.post('/contatos').send(maria).expect(201);
      expect(body).toMatchObject({
        telefone: '+5511999998888',
        ativo: true,
        maxEnviosDia: null,
      });
      id = body.id;
    });

    it('recusa telefone repetido, mesmo com outra máscara', () =>
      admin
        .post('/contatos')
        .send({ ...maria, telefone: '+55 11 999998888' })
        .expect(409));

    it.each([
      { telefone: '123' },
      { tipo: 'outro' },
      { nome: '  ' },
      { maxEnviosDia: 0 },
    ])('valida %o', (campo) =>
      admin
        .post('/contatos')
        .send({ ...maria, telefone: '11988887777', ...campo })
        .expect(400),
    );

    it('atualiza só os campos enviados', async () => {
      const { body } = await admin
        .patch(`/contatos/${id}`)
        .send({ maxEnviosDia: 3 })
        .expect(200);
      expect(body).toMatchObject({ nome: 'Maria', maxEnviosDia: 3 });
    });

    it('busca por nome, telefone com máscara e filtros', async () => {
      const total = async (query: string) =>
        (await admin.get(`/contatos?${query}`).expect(200)).body.total;
      expect(await total('busca=mar')).toBe(1);
      expect(await total('busca=(11)%2099999')).toBe(1);
      expect(await total('busca=joao')).toBe(0);
      expect(await total('tipo=nao_bolsista')).toBe(0);
      expect(await total('ativo=true&tipo=bolsista')).toBe(1);
    });

    it('DELETE apenas desativa', async () => {
      await admin.delete(`/contatos/${id}`).expect(200);
      const { body } = await admin.get(`/contatos/${id}`).expect(200);
      expect(body.ativo).toBe(false);
    });

    it('404 para id inexistente e 400 para id inválido', async () => {
      await admin.patch('/contatos/999999').send({ nome: 'x' }).expect(404);
      await admin.get('/contatos/abc').expect(400);
    });
  });

  describe('períodos e templates', () => {
    const periodo = {
      nome: 'Matrícula',
      dataInicio: '2027-02-01',
      dataFim: '2027-02-28',
      horaInicio: '08:00',
      horaFim: '18:00',
      diasSemana: [5, 1, 1],
      publico: 'bolsistas',
    };
    let id: number;
    const templates: number[] = [];

    const base = () => `/periodos/${id}/templates`;
    const novoTemplate = (texto: string) => admin.post(base()).send({ texto });

    it('cria inativo, com datas e dias normalizados', async () => {
      const { body } = await admin.post('/periodos').send(periodo).expect(201);
      expect(body).toMatchObject({
        ativo: false,
        dataInicio: '2027-02-01',
        diasSemana: [1, 5],
        templates: [],
      });
      id = body.id;
    });

    it.each([
      { publico: 'alunos' },
      { dataFim: '2027-01-01' },
      { horaFim: '08:00' },
      { dataInicio: '2027-02-30' },
      { diasSemana: [] },
    ])('valida %o', (campo) =>
      admin
        .post('/periodos')
        .send({ ...periodo, ...campo })
        .expect(400),
    );

    it('valida a atualização contra os valores salvos', () =>
      admin.patch(`/periodos/${id}`).send({ horaInicio: '19:00' }).expect(400));

    it('só ativa com 3 templates ativos', async () => {
      for (const texto of ['Oi {nome}', 'Olá {nome}']) {
        templates.push((await novoTemplate(texto).expect(201)).body.id);
      }
      await admin.patch(`/periodos/${id}`).send({ ativo: true }).expect(400);
      templates.push(
        (await novoTemplate('{periodo} {data}').expect(201)).body.id,
      );
      await admin.patch(`/periodos/${id}`).send({ ativo: true }).expect(200);
    });

    it('período ativo não perde o mínimo de templates', async () => {
      const url = `${base()}/${templates[0]}`;
      await admin.patch(url).send({ ativo: false }).expect(400);
      await admin.delete(url).expect(400);
      await admin.patch(url).send({ texto: 'Ei {nome}' }).expect(200);
    });

    it('rejeita variável desconhecida', () =>
      novoTemplate('Oi {apelido}').expect(400));

    it('aceita no máximo 5, mesmo com pedidos simultâneos', async () => {
      const respostas = await Promise.all(
        ['a', 'b', 'c', 'd'].map((texto) => novoTemplate(texto)),
      );
      expect(respostas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        201, 201, 400, 400,
      ]);
      expect((await admin.get(base()).expect(200)).body).toHaveLength(5);
    });

    it('o banco também barra o sexto template', async () => {
      await expect(
        prisma.template.create({ data: { periodoId: id, texto: 'extra' } }),
      ).rejects.toThrow(/máximo 5/);
    });

    it('não altera template de outro período', () =>
      admin
        .patch(`/periodos/999999/templates/${templates[0]}`)
        .send({ texto: 'x' })
        .expect(404));

    it('apaga o período junto com os templates', async () => {
      await admin.delete(`/periodos/${id}`).expect(204);
      await admin.get(`/periodos/${id}`).expect(404);
      expect(await prisma.template.count({ where: { periodoId: id } })).toBe(0);
    });
  });

  describe('configurações', () => {
    const config = {
      maxEnviosDiaPadrao: 2,
      fusoHorario: 'America/Manaus',
      intervaloMinS: 5,
      intervaloMaxS: 20,
    };

    it('salva e lê', async () => {
      await admin.put('/configuracoes').send(config).expect(200);
      const { body } = await admin.get('/configuracoes').expect(200);
      expect(body).toEqual(config);
    });

    it.each([
      { fusoHorario: 'Marte/Olympus' },
      { intervaloMaxS: 1 },
      { maxEnviosDiaPadrao: 0 },
    ])('valida %o', (campo) =>
      admin
        .put('/configuracoes')
        .send({ ...config, ...campo })
        .expect(400),
    );
  });
});
