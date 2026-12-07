import {
  BadRequestException,
  Controller,
  HttpCode,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ImportacaoService } from './importacao.service.js';

const TAMANHO_MAXIMO = 2 * 1024 * 1024;

const upload = FileInterceptor('arquivo', {
  limits: { fileSize: TAMANHO_MAXIMO, files: 1, fields: 0 },
});

function conteudo(arquivo?: { buffer: Buffer }) {
  if (!arquivo) throw new BadRequestException('Envie um arquivo CSV.');
  return arquivo.buffer;
}

@Controller('contatos/import')
export class ImportacaoController {
  constructor(private readonly importacao: ImportacaoService) {}

  @Post('preview')
  @HttpCode(200)
  @UseInterceptors(upload)
  previa(@UploadedFile() arquivo?: { buffer: Buffer }) {
    return this.importacao.previa(conteudo(arquivo));
  }

  @Post('confirm')
  @HttpCode(200)
  @UseInterceptors(upload)
  confirmar(@UploadedFile() arquivo?: { buffer: Buffer }) {
    return this.importacao.confirmar(conteudo(arquivo));
  }
}
