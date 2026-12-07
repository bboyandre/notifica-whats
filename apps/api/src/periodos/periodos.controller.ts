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
  atualizarPeriodoSchema,
  criarPeriodoSchema,
  type AtualizarPeriodo,
  type CriarPeriodo,
} from './periodos.schema.js';
import { PeriodosService } from './periodos.service.js';

@Controller('periodos')
export class PeriodosController {
  constructor(private readonly periodos: PeriodosService) {}

  @Get()
  listar() {
    return this.periodos.listar();
  }

  @Get(':id')
  buscar(@Param('id', { schema: idSchema }) id: number) {
    return this.periodos.buscar(id);
  }

  @Post()
  criar(@Body({ schema: criarPeriodoSchema }) data: CriarPeriodo) {
    return this.periodos.criar(data);
  }

  @Patch(':id')
  atualizar(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: atualizarPeriodoSchema }) data: AtualizarPeriodo,
  ) {
    return this.periodos.atualizar(id, data);
  }

  @Delete(':id')
  @HttpCode(204)
  apagar(@Param('id', { schema: idSchema }) id: number) {
    return this.periodos.apagar(id);
  }
}
