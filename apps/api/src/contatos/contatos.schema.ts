import { z } from 'zod';
import { maxEnviosSchema } from '../common/schemas.js';
import { normalizarTelefone } from './telefone.js';

export const telefoneSchema = z
  .string()
  .max(40)
  .transform((valor, ctx) => {
    const normalizado = normalizarTelefone(valor.trim());
    if (normalizado) return normalizado;
    ctx.addIssue({ code: 'custom', message: 'Telefone inválido' });
    return z.NEVER;
  });

const campos = {
  nome: z.string().trim().min(1, 'Informe o nome').max(120),
  telefone: telefoneSchema,
  endereco: z
    .string()
    .trim()
    .max(200)
    .transform((valor) => valor || null)
    .nullable(),
  tipo: z.enum(['bolsista', 'nao_bolsista']),
  ativo: z.boolean(),
  maxEnviosDia: maxEnviosSchema.nullable(),
};

export const criarContatoSchema = z.object({
  ...campos,
  endereco: campos.endereco.optional(),
  ativo: campos.ativo.optional(),
  maxEnviosDia: campos.maxEnviosDia.optional(),
});

export const atualizarContatoSchema = z.object(campos).partial();

export const filtroContatosSchema = z.object({
  busca: z.string().trim().max(120).optional(),
  tipo: campos.tipo.optional(),
  ativo: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
  pagina: z.coerce.number().int().min(1).max(100_000).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export type CriarContato = z.infer<typeof criarContatoSchema>;
export type AtualizarContato = z.infer<typeof atualizarContatoSchema>;
export type FiltroContatos = z.infer<typeof filtroContatosSchema>;
