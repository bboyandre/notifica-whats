import { ConflictException, Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../../common/prisma-errors.js';
import { gerarCsv } from '../../csv/csv.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  COLUNAS,
  lerCsv,
  type LinhaRejeitada,
  type LinhaValida,
} from './ler-csv.js';

/** Quantas linhas vão na resposta; o CSV de rejeitadas traz todas. */
const AMOSTRA = 50;

const paraContato = (l: LinhaValida) => ({
  nome: l.nome,
  telefone: l.telefone,
  tipo: l.tipo,
  endereco: l.endereco,
  ativo: l.ativo,
});

async function planejar(db: Prisma.TransactionClient, linhas: LinhaValida[]) {
  const existentes = await db.contato.findMany({
    where: { telefone: { in: linhas.map((l) => l.telefone) } },
    select: { telefone: true, ativo: true },
  });
  const ativoPorTelefone = new Map(
    existentes.map((c) => [c.telefone, c.ativo]),
  );

  return {
    novas: linhas.filter((l) => !ativoPorTelefone.has(l.telefone)),
    atualizacoes: linhas.filter((l) => ativoPorTelefone.has(l.telefone)),
    reativacoes: linhas.filter(
      (l) => l.ativo && ativoPorTelefone.get(l.telefone) === false,
    ),
  };
}

function relatorioDeErros(
  rejeitadas: LinhaRejeitada[],
  colunasIgnoradas: string[],
) {
  return {
    colunasIgnoradas,
    rejeitados: rejeitadas.length,
    erros: rejeitadas
      .slice(0, AMOSTRA)
      .map(({ linha, motivo }) => ({ linha, motivo })),
    csvRejeitados: rejeitadas.length
      ? gerarCsv(
          [...COLUNAS, 'linha', 'erro'],
          rejeitadas.map((r) => [
            ...COLUNAS.map((c) => r.valores[c]),
            String(r.linha),
            r.motivo,
          ]),
        )
      : null,
  };
}

@Injectable()
export class ImportacaoService {
  constructor(private readonly prisma: PrismaService) {}

  async previa(arquivo: Buffer) {
    const { validas, rejeitadas, colunasIgnoradas } = lerCsv(arquivo);
    const plano = await planejar(this.prisma, validas);
    const atualizar = new Set(plano.atualizacoes);

    return {
      criar: plano.novas.length,
      atualizar: plano.atualizacoes.length,
      reativar: plano.reativacoes.length,
      amostra: validas.slice(0, AMOSTRA).map((l) => ({
        ...l,
        acao: atualizar.has(l) ? 'atualizar' : 'criar',
      })),
      ...relatorioDeErros(rejeitadas, colunasIgnoradas),
    };
  }

  /** Grava as linhas válidas: ou todas, ou nenhuma. */
  async confirmar(arquivo: Buffer) {
    const { validas, rejeitadas, colunasIgnoradas } = lerCsv(arquivo);

    const resultado = await this.prisma
      .$transaction(
        async (tx) => {
          const plano = await planejar(tx, validas);
          await tx.contato.createMany({
            data: plano.novas.map(paraContato),
          });
          for (const linha of plano.atualizacoes) {
            await tx.contato.update({
              where: { telefone: linha.telefone },
              data: paraContato(linha),
            });
          }
          return {
            criados: plano.novas.length,
            atualizados: plano.atualizacoes.length,
            reativados: plano.reativacoes.length,
          };
        },
        { timeout: 60_000 },
      )
      .catch((error: unknown) => {
        if (!isUniqueViolation(error)) throw error;
        throw new ConflictException(
          'Os contatos mudaram durante a importação. Nada foi gravado; tente de novo.',
        );
      });

    return {
      ...resultado,
      ...relatorioDeErros(rejeitadas, colunasIgnoradas),
    };
  }
}
