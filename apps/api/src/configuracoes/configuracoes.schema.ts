import { z } from 'zod';
import { maxEnviosSchema } from '../common/schemas.js';

function fusoValido(fuso: string) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}

const intervalo = z.number().int().min(1).max(600);

export const configuracaoSchema = z
  .object({
    maxEnviosDiaPadrao: maxEnviosSchema,
    fusoHorario: z.string().max(60).refine(fusoValido, 'Fuso horário inválido'),
    intervaloMinS: intervalo,
    intervaloMaxS: intervalo,
  })
  .refine((c) => c.intervaloMaxS >= c.intervaloMinS, {
    message: 'O intervalo máximo deve ser maior ou igual ao mínimo',
    path: ['intervaloMaxS'],
  });

export type ConfiguracaoDto = z.infer<typeof configuracaoSchema>;
