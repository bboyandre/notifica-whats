import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup.js';

const email = 'csv@example.com';
const senha = 'senha-de-teste-123';

const planilha = [
  'nome;telefone;endereco;tipo;ativo',
  'Ana Atualizada;(11) 98888-7777;;nao_bolsista;',
  'Bruno;11977776666;Rua B;bolsista;sim',
  'Carla;11966665555;;bolsista;sim',
  'Sem Telefone;123;;bolsista;sim',
].join('\r\n');

describe('CSV de contatos (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: ReturnType<typeof request.agent>;

  const enviar = (rota: 'preview' | 'confirm', conteudo: string | Buffer) =>
    admin
      .post(`/contatos/import/${rota}`)
      .attach('arquivo', Buffer.from(conteudo), 'contatos.csv');

  const porTelefone = (telefone: string) =>
    prisma.contato.findUnique({ where: { telefone } });

  async function limpar() {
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

    const base = { tipo: 'bolsista' as const, endereco: 'Rua antiga' };
    await prisma.contato.createMany({
      data: [
        // Saiu da lista: não pode voltar sem a planilha pedir.
        {
          ...base,
          nome: 'Ana',
          telefone: '+5511988887777',
          ativo: false,
          maxEnviosDia: 4,
        },
        { ...base, nome: 'Bruno', telefone: '+5511977776666', ativo: false },
      ],
    });
  });

  afterAll(async () => {
    await limpar();
    await app.close();
  });

  it('exige sessão', async () => {
    const http = request(app.getHttpServer());
    await http.get('/contatos/export.csv').expect(401);
    await http.post('/contatos/import/preview').expect(401);
    await http.post('/contatos/import/confirm').expect(401);
  });

  it('a prévia não grava nada', async () => {
    const { body } = await enviar('preview', planilha).expect(200);
    expect(body).toMatchObject({
      criar: 1,
      atualizar: 2,
      reativar: 1,
      rejeitados: 1,
      erros: [{ linha: 5, motivo: 'Telefone inválido' }],
    });
    expect(body.csvRejeitados).toContain('Sem Telefone;123;;bolsista;sim;5');
    expect(await prisma.contato.count()).toBe(2);
  });

  it('confirma criando e atualizando por telefone', async () => {
    const { body } = await enviar('confirm', planilha).expect(200);
    expect(body).toMatchObject({
      criados: 1,
      atualizados: 2,
      reativados: 1,
      rejeitados: 1,
    });
    // Células vazias preservam endereço e situação.
    expect(await porTelefone('+5511988887777')).toMatchObject({
      nome: 'Ana Atualizada',
      tipo: 'nao_bolsista',
      endereco: 'Rua antiga',
      ativo: false,
      maxEnviosDia: 4,
    });
    expect(await porTelefone('+5511977776666')).toMatchObject({
      endereco: 'Rua B',
      ativo: true,
    });
    expect(await prisma.contato.count()).toBe(3);
  });

  it('importa milhares de linhas', async () => {
    const linhas = Array.from(
      { length: 3000 },
      (_, i) => `Pessoa ${i},119${String(50_000_000 + i)},bolsista`,
    );
    const csv = ['nome,telefone,tipo', ...linhas].join('\n');
    expect((await enviar('confirm', csv).expect(200)).body.criados).toBe(3000);
    expect((await enviar('confirm', csv).expect(200)).body.atualizados).toBe(
      3000,
    );
    await prisma.contato.deleteMany({
      where: { nome: { startsWith: 'Pessoa ' } },
    });
  });

  it('exporta com BOM, respeitando os filtros e sem fórmulas', async () => {
    await prisma.contato.create({
      data: {
        nome: '=HYPERLINK("http://mal.example")',
        telefone: '+5511955554444',
        tipo: 'nao_bolsista',
      },
    });
    const resposta = await admin
      .get('/contatos/export.csv?tipo=nao_bolsista')
      .expect(200)
      .expect('Content-Type', /text\/csv/)
      .expect('Content-Disposition', /contatos\.csv/);
    const linhas = resposta.text.trimEnd().split('\r\n');
    expect(linhas[0]).toBe('﻿nome;telefone;endereco;tipo;ativo');
    expect(linhas).toHaveLength(3);
    expect(linhas[1]).toContain(`"'=HYPERLINK(""http://mal.example"")"`);
    expect(linhas[2]).toBe(
      "Ana Atualizada;'+5511988887777;Rua antiga;nao_bolsista;nao",
    );
  });

  it('recusa arquivo grande, ausente ou inválido', async () => {
    await enviar('preview', Buffer.alloc(2 * 1024 * 1024 + 1, 'a')).expect(413);
    await admin.post('/contatos/import/preview').expect(400);
    await enviar('confirm', 'a;b\n1;2').expect(400);
  });
});
