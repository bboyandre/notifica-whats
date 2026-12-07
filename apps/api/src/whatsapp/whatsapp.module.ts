import { Module } from '@nestjs/common';
import { BaileysProvider } from './baileys.provider.js';
import { SessaoBaileys, SessaoEmDisco } from './baileys.socket.js';
import { WhatsAppController } from './whatsapp.controller.js';
import { WhatsAppProvider } from './whatsapp.provider.js';

@Module({
  controllers: [WhatsAppController],
  providers: [
    { provide: SessaoBaileys, useClass: SessaoEmDisco },
    { provide: WhatsAppProvider, useClass: BaileysProvider },
  ],
  exports: [WhatsAppProvider],
})
export class WhatsAppModule {}
