import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  DisconnectReason,
  type ConnectionState,
  type proto,
  type WASocket,
} from 'baileys';
import QRCode from 'qrcode';
import { SessaoBaileys } from './baileys.socket.js';
import {
  NumeroSemWhatsApp,
  WhatsAppIndisponivel,
  WhatsAppProvider,
  type StatusWhatsApp,
} from './whatsapp.provider.js';

const ESPERA_INICIAL_MS = 2_000;
const ESPERA_MAXIMA_MS = 60_000;
const MENSAGENS_GUARDADAS = 500;

const desconectado = (motivo: string | null = null): StatusWhatsApp => ({
  estado: 'desconectado',
  numero: null,
  qr: null,
  motivo,
});

@Injectable()
export class BaileysProvider
  extends WhatsAppProvider
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger('WhatsApp');
  private readonly enviadas = new Map<string, proto.IMessage>();
  private atual = desconectado();
  private socket?: WASocket;
  private timer?: NodeJS.Timeout;
  /** Muda a cada conexão ou encerramento, para ignorar eventos antigos. */
  private geracao = 0;
  private tentativas = 0;

  constructor(private readonly sessao: SessaoBaileys) {
    super();
  }

  async onModuleInit() {
    // Sem sessão salva, só conecta quando o admin pedir.
    if (await this.sessao.existe()) await this.conectar();
  }

  onModuleDestroy() {
    // Fecha a conexão sem desparear.
    this.encerrar();
  }

  status() {
    return this.atual;
  }

  async reconectar() {
    this.encerrar();
    this.tentativas = 0;
    await this.conectar();
  }

  async desparear() {
    const socket = this.atual.estado === 'conectado' ? this.socket : undefined;
    // Ignora os eventos de fechamento que o logout dispara.
    this.geracao++;
    await socket?.logout().catch((error: unknown) => {
      this.logger.warn(`Falha ao avisar o logout: ${String(error)}`);
    });
    this.encerrar();
    await this.sessao.apagar();
  }

  async enviar(telefone: string, texto: string) {
    const socket = this.socket;
    if (!socket || this.atual.estado !== 'conectado') {
      throw new WhatsAppIndisponivel();
    }
    // O WhatsApp informa o identificador certo, inclusive para números
    // brasileiros antigos registrados sem o nono dígito.
    const [destino] = (await socket.onWhatsApp(telefone)) ?? [];
    if (!destino?.exists) throw new NumeroSemWhatsApp();

    const enviada = await socket.sendMessage(destino.jid, { text: texto });
    this.guardar(enviada?.key.id, enviada?.message);
  }

  private guardar(id?: string | null, mensagem?: proto.IMessage | null) {
    if (!id || !mensagem) return;
    this.enviadas.set(id, mensagem);
    if (this.enviadas.size > MENSAGENS_GUARDADAS) {
      this.enviadas.delete(this.enviadas.keys().next().value!);
    }
  }

  private encerrar(motivo: string | null = null) {
    this.geracao++;
    clearTimeout(this.timer);
    this.fechar(this.socket);
    this.socket = undefined;
    this.atual = desconectado(motivo);
  }

  /** Falhas em segundo plano são registradas, sem derrubar a API. */
  private ignorarFalha = (error: unknown) => {
    this.logger.error(String(error));
  };

  private fechar(socket?: WASocket) {
    Promise.resolve(socket?.end(undefined)).catch(this.ignorarFalha);
  }

  private async conectar() {
    const geracao = ++this.geracao;
    this.atual = { ...desconectado(this.atual.motivo), estado: 'conectando' };
    try {
      const { socket, pareado } = await this.sessao.abrir((id) =>
        this.enviadas.get(id),
      );
      // Outro pedido chegou enquanto esta conexão abria.
      if (geracao !== this.geracao) return this.fechar(socket);

      this.socket = socket;
      socket.ev.on('connection.update', (update) => {
        if (geracao !== this.geracao) return;
        this.aoAtualizar(update, socket, pareado(), geracao).catch(
          this.ignorarFalha,
        );
      });
    } catch (error) {
      if (geracao !== this.geracao) return;
      this.logger.error(`Não foi possível conectar: ${String(error)}`);
      this.atual = desconectado('Não foi possível iniciar a conexão.');
    }
  }

  private async aoAtualizar(
    { connection, qr, lastDisconnect }: Partial<ConnectionState>,
    socket: WASocket,
    pareado: boolean,
    geracao: number,
  ) {
    if (qr) {
      const imagem = await QRCode.toDataURL(qr, { margin: 2, width: 320 });
      if (geracao !== this.geracao) return;
      this.atual = { ...desconectado(), estado: 'aguardando_qr', qr: imagem };
    }

    if (connection === 'open') {
      this.tentativas = 0;
      const numero = socket.user?.id.split(/[:@]/)[0];
      this.atual = {
        ...desconectado(),
        estado: 'conectado',
        numero: numero ? `+${numero}` : null,
      };
      this.logger.log('Conectado');
    }

    if (connection === 'close') {
      const erro = lastDisconnect?.error as
        { output?: { statusCode?: number } } | undefined;
      await this.aoFechar(erro?.output?.statusCode, pareado);
    }
  }

  private async aoFechar(codigo: number | undefined, pareado: boolean) {
    this.logger.warn(`Conexão fechada (código ${codigo ?? 'desconhecido'})`);

    switch (codigo) {
      case DisconnectReason.loggedOut:
        this.encerrar(
          'O aparelho foi desconectado pelo celular. Pareie novamente.',
        );
        return this.sessao.apagar();
      case DisconnectReason.forbidden:
        return this.encerrar(
          'O WhatsApp recusou este número. Verifique no celular se ele foi bloqueado.',
        );
      case DisconnectReason.connectionReplaced:
        return this.encerrar(
          'A sessão foi aberta em outro lugar. Confira se há outra API rodando com este número.',
        );
      case DisconnectReason.restartRequired:
        // Passo normal logo depois de ler o QR code.
        return this.agendar(0);
    }

    if (!pareado) {
      return this.encerrar('O QR code expirou. Clique em conectar de novo.');
    }
    const espera = Math.min(
      ESPERA_INICIAL_MS * 2 ** this.tentativas++,
      ESPERA_MAXIMA_MS,
    );
    this.agendar(espera, 'A conexão caiu. Tentando reconectar.');
  }

  private agendar(espera: number, motivo: string | null = null) {
    this.encerrar(motivo);
    this.atual = { ...this.atual, estado: 'conectando' };
    this.timer = setTimeout(() => void this.conectar(), espera);
  }
}
