import { Module } from '@nestjs/common';
import { ContatosController } from './contatos.controller.js';
import { ContatosService } from './contatos.service.js';
import { ImportacaoController } from './importacao/importacao.controller.js';
import { ImportacaoService } from './importacao/importacao.service.js';

@Module({
  controllers: [ContatosController, ImportacaoController],
  providers: [ContatosService, ImportacaoService],
})
export class ContatosModule {}
