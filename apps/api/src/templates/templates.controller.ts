import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { idSchema } from '../common/schemas.js';
import {
  atualizarTemplateSchema,
  criarTemplateSchema,
  type AtualizarTemplate,
  type CriarTemplate,
} from './templates.schema.js';
import { TemplatesService } from './templates.service.js';

@Controller('periodos/:periodoId/templates')
export class TemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Get()
  listar(@Param('periodoId', { schema: idSchema }) periodoId: number) {
    return this.templates.listar(periodoId);
  }

  @Post()
  criar(
    @Param('periodoId', { schema: idSchema }) periodoId: number,
    @Body({ schema: criarTemplateSchema }) data: CriarTemplate,
  ) {
    return this.templates.criar(periodoId, data);
  }

  @Patch(':id')
  atualizar(
    @Param('periodoId', { schema: idSchema }) periodoId: number,
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: atualizarTemplateSchema }) data: AtualizarTemplate,
  ) {
    return this.templates.atualizar(periodoId, id, data);
  }

  @Delete(':id')
  @HttpCode(204)
  apagar(
    @Param('periodoId', { schema: idSchema }) periodoId: number,
    @Param('id', { schema: idSchema }) id: number,
  ) {
    return this.templates.apagar(periodoId, id);
  }
}
