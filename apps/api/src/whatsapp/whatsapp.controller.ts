import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
} from '@nestjs/common';
import { z } from 'zod';
import { telefoneSchema } from '../contatos/contatos.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  NumeroSemWhatsApp,
  WhatsAppIndisponivel,
  WhatsAppProvider,
} from './whatsapp.provider.js';

const testeSchema = z.object({
  telefone: telefoneSchema,
  mensagem: z.string().trim().min(1, 'Escreva a mensagem').max(1000),
});

@Controller('whatsapp')
export class WhatsAppController {
  constructor(
    private readonly whatsapp: WhatsAppProvider,
    private readonly prisma: PrismaService,
  ) {}

  @Get('status')
  @Header('Cache-Control', 'no-store')
  status() {
    return this.whatsapp.status();
  }

  @Post('reconnect')
  @HttpCode(204)
  reconectar() {
    return this.whatsapp.reconectar();
  }

  @Post('logout')
  @HttpCode(204)
  desparear() {
    return this.whatsapp.desparear();
  }

  @Post('test')
  @HttpCode(204)
  async testar(
    @Body({ schema: testeSchema })
    { telefone, mensagem }: z.infer<typeof testeSchema>,
  ) {
    const contato = await this.prisma.contato.findUnique({
      where: { telefone },
    });
    if (contato && !contato.ativo) {
      throw new BadRequestException(
        'Este número é de um contato inativo, que não deve receber mensagens.',
      );
    }

    try {
      await this.whatsapp.enviar(telefone, mensagem);
    } catch (error) {
      if (error instanceof WhatsAppIndisponivel) {
        throw new ConflictException(error.message);
      }
      if (error instanceof NumeroSemWhatsApp) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }
}
