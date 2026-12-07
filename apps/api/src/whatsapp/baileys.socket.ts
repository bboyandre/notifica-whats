import { mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Logger } from '@nestjs/common';
import makeWASocket, {
  Browsers,
  useMultiFileAuthState,
  type proto,
  type WASocket,
} from 'baileys';
import { pino } from 'pino';
import { env } from '../env.js';

/** O que o provedor usa do Baileys. Separado para poder simular nos testes. */
export abstract class SessaoBaileys {
  abstract abrir(
    buscarMensagem: (id: string) => proto.IMessage | undefined,
  ): Promise<{ socket: WASocket; pareado: () => boolean }>;
  /** Há uma sessão pareada salva em disco? */
  abstract existe(): Promise<boolean>;
  abstract apagar(): Promise<void>;
}

export class SessaoEmDisco extends SessaoBaileys {
  private readonly pasta = env.WHATSAPP_SESSION_DIR;

  async abrir(buscarMensagem: (id: string) => proto.IMessage | undefined) {
    // As credenciais dão controle do número: só o dono do processo lê.
    await mkdir(this.pasta, { recursive: true, mode: 0o700 });
    const { state, saveCreds } = await useMultiFileAuthState(this.pasta);
    const socket = makeWASocket({
      auth: state,
      browser: Browsers.ubuntu('Chrome'),
      logger: pino({ level: 'silent' }),
      // Mantém as notificações chegando no celular.
      markOnlineOnConnect: false,
      syncFullHistory: false,
      // Usado quando o destinatário pede o reenvio de uma mensagem.
      getMessage: async (key) => buscarMensagem(key.id ?? ''),
    });
    socket.ev.on('creds.update', () => {
      saveCreds().catch((error: unknown) => {
        new Logger('WhatsApp').error(`Sessão não foi salva: ${String(error)}`);
      });
    });
    return { socket, pareado: () => Boolean(state.creds.me?.id) };
  }

  async existe() {
    try {
      const creds = await readFile(join(this.pasta, 'creds.json'), 'utf8');
      return Boolean((JSON.parse(creds) as { me?: unknown }).me);
    } catch {
      return false;
    }
  }

  async apagar() {
    const arquivos = await readdir(this.pasta).catch(() => []);
    // Só os arquivos do Baileys; a pasta pode ser um volume montado.
    await Promise.all(
      arquivos
        .filter((nome) => nome.endsWith('.json'))
        .map((nome) => rm(join(this.pasta, nome), { force: true })),
    );
  }
}
