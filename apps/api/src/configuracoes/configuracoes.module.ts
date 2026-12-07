import { Module } from '@nestjs/common';
import { ConfiguracoesController } from './configuracoes.controller.js';

@Module({ controllers: [ConfiguracoesController] })
export class ConfiguracoesModule {}
