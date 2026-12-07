import { z } from 'zod';

export const VARIAVEIS = ['{nome}', '{periodo}', '{data}'];

/** Falso se sobrar alguma chave depois de remover as variáveis aceitas. */
export function usaApenasVariaveisConhecidas(texto: string) {
  const resto = VARIAVEIS.reduce((t, v) => t.replaceAll(v, ''), texto);
  return !/[{}]/.test(resto);
}

const texto = z
  .string()
  .trim()
  .min(1, 'Escreva a mensagem')
  .max(1000)
  .refine(
    usaApenasVariaveisConhecidas,
    `Variável desconhecida. Aceitas: ${VARIAVEIS.join(', ')}`,
  );

export const criarTemplateSchema = z.object({
  texto,
  ativo: z.boolean().optional(),
});

export const atualizarTemplateSchema = z
  .object({ texto, ativo: z.boolean() })
  .partial();

export type CriarTemplate = z.infer<typeof criarTemplateSchema>;
export type AtualizarTemplate = z.infer<typeof atualizarTemplateSchema>;
