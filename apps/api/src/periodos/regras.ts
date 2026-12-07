import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';

export const MIN_TEMPLATES_ATIVOS = 3;
export const MAX_TEMPLATES = 5;

/**
 * Bloqueia o período até o fim da transação, para que ativação e mudanças nos
 * templates não furem as regras quando acontecem ao mesmo tempo.
 */
export async function bloquearPeriodo(
  tx: Prisma.TransactionClient,
  id: number,
) {
  await tx.$queryRaw`SELECT id FROM periodos WHERE id = ${id} FOR UPDATE`;
  const periodo = await tx.periodo.findUnique({
    where: { id },
    include: { templates: { orderBy: { id: 'asc' } } },
  });
  if (!periodo) throw new NotFoundException('Período não encontrado');
  return periodo;
}
