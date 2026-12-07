import { z } from 'zod';

export const idSchema = z.coerce.number().int().positive().max(2_147_483_647);

export const maxEnviosSchema = z.number().int().min(1).max(10);
