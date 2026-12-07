import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';

/** Configuração compartilhada entre o servidor e os testes e2e. */
export function setupApp(app: INestApplication) {
  app.use(cookieParser());
  app.enableShutdownHooks();
}
