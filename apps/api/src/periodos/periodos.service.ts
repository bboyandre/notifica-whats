import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isNotFound } from '../common/prisma-errors.js';
import type { Periodo, Template } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AtualizarPeriodo, CriarPeriodo } from './periodos.schema.js';
import { bloquearPeriodo, MIN_TEMPLATES_ATIVOS } from './regras.js';

const paraData = (iso: string) => new Date(`${iso}T00:00:00Z`);
const paraIso = (data: Date) => data.toISOString().slice(0, 10);

function apresentar<T extends Periodo & { templates: Template[] }>(periodo: T) {
  return {
    ...periodo,
    dataInicio: paraIso(periodo.dataInicio),
    dataFim: paraIso(periodo.dataFim),
  };
}

function validarIntervalos(p: {
  dataInicio: string;
  dataFim: string;
  horaInicio: string;
  horaFim: string;
}) {
  if (p.dataFim < p.dataInicio) {
    throw new BadRequestException(
      'A data final deve ser igual ou posterior à inicial',
    );
  }
  if (p.horaFim <= p.horaInicio) {
    throw new BadRequestException('A hora final deve ser posterior à inicial');
  }
}

const include = { templates: { orderBy: { id: 'asc' } } } as const;

@Injectable()
export class PeriodosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar() {
    const periodos = await this.prisma.periodo.findMany({
      include,
      orderBy: [{ dataInicio: 'desc' }, { id: 'desc' }],
    });
    return periodos.map(apresentar);
  }

  async buscar(id: number) {
    const periodo = await this.prisma.periodo.findUnique({
      where: { id },
      include,
    });
    if (!periodo) throw new NotFoundException('Período não encontrado');
    return apresentar(periodo);
  }

  async criar(data: CriarPeriodo) {
    validarIntervalos(data);
    const periodo = await this.prisma.periodo.create({
      data: {
        ...data,
        dataInicio: paraData(data.dataInicio),
        dataFim: paraData(data.dataFim),
      },
      include,
    });
    return apresentar(periodo);
  }

  atualizar(id: number, data: AtualizarPeriodo) {
    return this.prisma.$transaction(async (tx) => {
      const atual = await bloquearPeriodo(tx, id);
      validarIntervalos({ ...apresentar(atual), ...data });

      const ativos = atual.templates.filter((t) => t.ativo).length;
      if (data.ativo && ativos < MIN_TEMPLATES_ATIVOS) {
        throw new BadRequestException(
          `Para ativar o período são necessários ao menos ${MIN_TEMPLATES_ATIVOS} templates ativos`,
        );
      }

      const periodo = await tx.periodo.update({
        where: { id },
        data: {
          ...data,
          dataInicio: data.dataInicio && paraData(data.dataInicio),
          dataFim: data.dataFim && paraData(data.dataFim),
        },
        include,
      });
      return apresentar(periodo);
    });
  }

  async apagar(id: number) {
    try {
      await this.prisma.periodo.delete({ where: { id } });
    } catch (error) {
      if (isNotFound(error)) {
        throw new NotFoundException('Período não encontrado');
      }
      throw error;
    }
  }
}
