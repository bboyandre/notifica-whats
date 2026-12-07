import { Body, Controller, Get, Put } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  configuracaoSchema,
  type ConfiguracaoDto,
} from './configuracoes.schema.js';

const select = {
  maxEnviosDiaPadrao: true,
  fusoHorario: true,
  intervaloMinS: true,
  intervaloMaxS: true,
} as const;

@Controller('configuracoes')
export class ConfiguracoesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  buscar() {
    return this.salvarLinha({});
  }

  @Put()
  salvar(@Body({ schema: configuracaoSchema }) data: ConfiguracaoDto) {
    return this.salvarLinha(data);
  }

  private salvarLinha(data: Partial<ConfiguracaoDto>) {
    return this.prisma.configuracao.upsert({
      where: { id: 1 },
      create: { ...data, id: 1 },
      update: data,
      select,
    });
  }
}
