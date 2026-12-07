import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import {
  bloquearPeriodo,
  MAX_TEMPLATES,
  MIN_TEMPLATES_ATIVOS,
} from '../periodos/regras.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AtualizarTemplate, CriarTemplate } from './templates.schema.js';

type PeriodoBloqueado = Awaited<ReturnType<typeof bloquearPeriodo>>;

function encontrar(periodo: PeriodoBloqueado, id: number) {
  const template = periodo.templates.find((t) => t.id === id);
  if (!template) throw new NotFoundException('Template não encontrado');
  return template;
}

/** Um período ativo não pode ficar com menos templates ativos que o mínimo. */
function protegerMinimo(periodo: PeriodoBloqueado) {
  const ativos = periodo.templates.filter((t) => t.ativo).length;
  if (periodo.ativo && ativos <= MIN_TEMPLATES_ATIVOS) {
    throw new BadRequestException(
      `Um período ativo precisa de ao menos ${MIN_TEMPLATES_ATIVOS} templates ativos. Desative o período antes.`,
    );
  }
}

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(periodoId: number) {
    const periodo = await this.prisma.periodo.findUnique({
      where: { id: periodoId },
      include: { templates: { orderBy: { id: 'asc' } } },
    });
    if (!periodo) throw new NotFoundException('Período não encontrado');
    return periodo.templates;
  }

  criar(periodoId: number, data: CriarTemplate) {
    return this.noPeriodo(periodoId, (tx, periodo) => {
      if (periodo.templates.length >= MAX_TEMPLATES) {
        throw new BadRequestException(
          `Um período aceita no máximo ${MAX_TEMPLATES} templates`,
        );
      }
      return tx.template.create({ data: { ...data, periodoId } });
    });
  }

  atualizar(periodoId: number, id: number, data: AtualizarTemplate) {
    return this.noPeriodo(periodoId, (tx, periodo) => {
      const template = encontrar(periodo, id);
      if (template.ativo && data.ativo === false) protegerMinimo(periodo);
      return tx.template.update({ where: { id }, data });
    });
  }

  apagar(periodoId: number, id: number) {
    return this.noPeriodo(periodoId, async (tx, periodo) => {
      if (encontrar(periodo, id).ativo) protegerMinimo(periodo);
      await tx.template.delete({ where: { id } });
    });
  }

  private noPeriodo<T>(
    periodoId: number,
    acao: (
      tx: Prisma.TransactionClient,
      periodo: PeriodoBloqueado,
    ) => Promise<T>,
  ) {
    return this.prisma.$transaction(async (tx) =>
      acao(tx, await bloquearPeriodo(tx, periodoId)),
    );
  }
}
