import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';

/** Libera uma rota do guard global de admin. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
