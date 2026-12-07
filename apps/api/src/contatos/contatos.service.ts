import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isNotFound, isUniqueViolation } from '../common/prisma-errors.js';
import { gerarCsv } from '../csv/csv.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { COLUNAS } from './importacao/ler-csv.js';
import type {
  AtualizarContato,
  CriarContato,
  FiltroContatos,
} from './contatos.schema.js';

function filtrar({
  busca,
  tipo,
  ativo,
}: FiltroContatos): Prisma.ContatoWhereInput {
  const where: Prisma.ContatoWhereInput = { tipo, ativo };
  if (!busca) return where;

  where.OR = [{ nome: { contains: busca, mode: 'insensitive' } }];
  // Busca por telefone aceita máscara: "(11) 9999" encontra "+55119999…".
  const digitos = busca.replace(/\D/g, '');
  if (digitos && !/\p{L}/u.test(busca)) {
    where.OR.push({ telefone: { contains: digitos } });
  }
  return where;
}

function traduzirErro(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw new ConflictException(
      'Já existe um contato com este telefone (pode estar inativo)',
    );
  }
  if (isNotFound(error)) {
    throw new NotFoundException('Contato não encontrado');
  }
  throw error;
}

@Injectable()
export class ContatosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(filtro: FiltroContatos) {
    const where = filtrar(filtro);
    const [itens, total] = await this.prisma.$transaction([
      this.prisma.contato.findMany({
        where,
        orderBy: [{ nome: 'asc' }, { id: 'asc' }],
        skip: (filtro.pagina - 1) * filtro.porPagina,
        take: filtro.porPagina,
      }),
      this.prisma.contato.count({ where }),
    ]);
    return { itens, total };
  }

  /** Mesmos filtros da listagem, sem paginação. */
  async exportar(filtro: FiltroContatos) {
    const contatos = await this.prisma.contato.findMany({
      where: filtrar(filtro),
      orderBy: [{ nome: 'asc' }, { id: 'asc' }],
    });
    return gerarCsv(
      [...COLUNAS],
      contatos.map((c) => [
        c.nome,
        c.telefone,
        c.endereco ?? '',
        c.tipo,
        c.ativo ? 'sim' : 'nao',
      ]),
    );
  }

  async buscar(id: number) {
    const contato = await this.prisma.contato.findUnique({ where: { id } });
    if (!contato) throw new NotFoundException('Contato não encontrado');
    return contato;
  }

  criar(data: CriarContato) {
    return this.prisma.contato.create({ data }).catch(traduzirErro);
  }

  atualizar(id: number, data: AtualizarContato) {
    return this.prisma.contato
      .update({ where: { id }, data })
      .catch(traduzirErro);
  }

  /** Contatos nunca são apagados, para preservar o histórico de envios. */
  desativar(id: number) {
    return this.atualizar(id, { ativo: false });
  }
}
