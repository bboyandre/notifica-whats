import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { ConfiguracoesModule } from './configuracoes/configuracoes.module.js';
import { ContatosModule } from './contatos/contatos.module.js';
import { HealthController } from './health/health.controller.js';
import { PeriodosModule } from './periodos/periodos.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { TemplatesModule } from './templates/templates.module.js';
import { WhatsAppModule } from './whatsapp/whatsapp.module.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    ContatosModule,
    PeriodosModule,
    TemplatesModule,
    ConfiguracoesModule,
    WhatsAppModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_PIPE, useValue: new StandardSchemaValidationPipe() },
  ],
})
export class AppModule {}
