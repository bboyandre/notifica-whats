import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { idSchema } from '../common/schemas.js';
import {
  atualizarContatoSchema,
  criarContatoSchema,
  filtroContatosSchema,
  type AtualizarContato,
  type CriarContato,
  type FiltroContatos,
} from './contatos.schema.js';
import { ContatosService } from './contatos.service.js';

@Controller('contatos')
export class ContatosController {
  constructor(private readonly contatos: ContatosService) {}

  @Get()
  listar(@Query({ schema: filtroContatosSchema }) filtro: FiltroContatos) {
    return this.contatos.listar(filtro);
  }

  // Precisa vir antes de `:id`.
  @Get('export.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="contatos.csv"')
  @Header('Cache-Control', 'no-store')
  exportar(@Query({ schema: filtroContatosSchema }) filtro: FiltroContatos) {
    return this.contatos.exportar(filtro);
  }

  @Get(':id')
  buscar(@Param('id', { schema: idSchema }) id: number) {
    return this.contatos.buscar(id);
  }

  @Post()
  criar(@Body({ schema: criarContatoSchema }) data: CriarContato) {
    return this.contatos.criar(data);
  }

  @Patch(':id')
  atualizar(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: atualizarContatoSchema }) data: AtualizarContato,
  ) {
    return this.contatos.atualizar(id, data);
  }

  @Delete(':id')
  desativar(@Param('id', { schema: idSchema }) id: number) {
    return this.contatos.desativar(id);
  }
}
