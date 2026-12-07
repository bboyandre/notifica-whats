import { z } from 'zod';

const data = z.iso.date('Data inválida');
const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');

const campos = {
  nome: z.string().trim().min(1, 'Informe o nome').max(120),
  dataInicio: data,
  dataFim: data,
  horaInicio: hora,
  horaFim: hora,
  diasSemana: z
    .array(z.number().int().min(0).max(6))
    .min(1, 'Escolha ao menos um dia')
    .transform((dias) => [...new Set(dias)].sort((a, b) => a - b)),
  publico: z.enum(['todos', 'bolsistas', 'nao_bolsistas']),
};

// Um período nasce inativo: só pode ser ativado depois de ter templates.
export const criarPeriodoSchema = z.object(campos);

export const atualizarPeriodoSchema = z
  .object({ ...campos, ativo: z.boolean() })
  .partial();

export type CriarPeriodo = z.infer<typeof criarPeriodoSchema>;
export type AtualizarPeriodo = z.infer<typeof atualizarPeriodoSchema>;
