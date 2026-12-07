import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

export const loginSchema = z.object({
  email: emailSchema,
  senha: z.string().min(1).max(200),
});

export type LoginDto = z.infer<typeof loginSchema>;
