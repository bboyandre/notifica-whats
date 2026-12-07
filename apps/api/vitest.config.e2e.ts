import { defineConfig } from 'vitest/config';
import { urlDeTeste } from './test/banco-de-teste.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: './test/global-setup.ts',
    env: {
      DATABASE_URL: urlDeTeste(),
      // Pasta sem sessão: os testes nunca conectam ao WhatsApp.
      WHATSAPP_SESSION_DIR: '/nonexistent/notifica-whats-test',
    },
    // Todos os arquivos usam o mesmo banco.
    fileParallelism: false,
  },
});
