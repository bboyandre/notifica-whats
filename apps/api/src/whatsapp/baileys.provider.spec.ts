import { EventEmitter } from 'node:events';
import { DisconnectReason, type WASocket } from 'baileys';
import { BaileysProvider } from './baileys.provider.js';
import { SessaoBaileys } from './baileys.socket.js';
import {
  NumeroSemWhatsApp,
  WhatsAppIndisponivel,
} from './whatsapp.provider.js';

function socketFalso() {
  return {
    ev: new EventEmitter(),
    user: { id: '5511999998888:7@s.whatsapp.net' },
    end: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined),
    onWhatsApp: vi.fn().mockResolvedValue([{ exists: true, jid: 'x@jid' }]),
    sendMessage: vi.fn().mockResolvedValue(undefined),
  };
}

class SessaoFalsa extends SessaoBaileys {
  sockets: ReturnType<typeof socketFalso>[] = [];
  pareada = false;
  apagar = vi.fn(async () => {
    this.pareada = false;
  });

  async abrir() {
    const socket = socketFalso();
    this.sockets.push(socket);
    return {
      socket: socket as unknown as WASocket,
      pareado: () => this.pareada,
    };
  }

  async existe() {
    return this.pareada;
  }

  get ultimo() {
    return this.sockets.at(-1)!;
  }
}

describe('BaileysProvider', () => {
  let sessao: SessaoFalsa;
  let whatsapp: BaileysProvider;

  const emitir = async (update: object) => {
    sessao.ultimo.ev.emit('connection.update', update);
    await vi.advanceTimersByTimeAsync(0);
  };
  const fechar = (statusCode: number) =>
    emitir({
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode } } },
    });
  const abrir = async () => {
    sessao.pareada = true;
    await whatsapp.reconectar();
    await emitir({ connection: 'open' });
  };

  beforeEach(() => {
    vi.useFakeTimers();
    sessao = new SessaoFalsa();
    whatsapp = new BaileysProvider(sessao);
  });

  afterEach(() => {
    whatsapp.onModuleDestroy();
    vi.useRealTimers();
  });

  it('não conecta sozinho sem sessão salva', async () => {
    await whatsapp.onModuleInit();
    expect(sessao.sockets).toHaveLength(0);
    expect(whatsapp.status().estado).toBe('desconectado');
  });

  it('conecta sozinho quando já está pareado', async () => {
    sessao.pareada = true;
    await whatsapp.onModuleInit();
    expect(sessao.sockets).toHaveLength(1);
  });

  it('mostra o QR code e depois o número conectado', async () => {
    await whatsapp.reconectar();
    await emitir({ qr: 'codigo-de-pareamento' });
    await vi.waitFor(() =>
      expect(whatsapp.status().estado).toBe('aguardando_qr'),
    );
    expect(whatsapp.status().qr).toMatch(/^data:image\/png;base64,/);

    await emitir({ connection: 'open' });
    expect(whatsapp.status()).toEqual({
      estado: 'conectado',
      numero: '+5511999998888',
      qr: null,
      motivo: null,
    });
  });

  it('não fica pedindo QR code depois que ele expira', async () => {
    await whatsapp.reconectar();
    await fechar(DisconnectReason.timedOut);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(sessao.sockets).toHaveLength(1);
    expect(whatsapp.status().motivo).toContain('expirou');
  });

  it('reconecta na hora depois do pareamento', async () => {
    await whatsapp.reconectar();
    await fechar(DisconnectReason.restartRequired);
    expect(sessao.sockets).toHaveLength(2);
  });

  it('reconecta com espera crescente quando a conexão cai', async () => {
    await abrir();
    for (const [esperaMs, total] of [
      [2_000, 2],
      [4_000, 3],
      [8_000, 4],
    ]) {
      await fechar(DisconnectReason.connectionClosed);
      await vi.advanceTimersByTimeAsync(esperaMs - 1);
      expect(sessao.sockets).toHaveLength(total - 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(sessao.sockets).toHaveLength(total);
    }
  });

  it('apaga a sessão se o celular desconectar o aparelho', async () => {
    await abrir();
    await fechar(DisconnectReason.loggedOut);
    expect(sessao.apagar).toHaveBeenCalled();
    expect(whatsapp.status().estado).toBe('desconectado');
  });

  it.each([DisconnectReason.forbidden, DisconnectReason.connectionReplaced])(
    'não insiste depois do código %s',
    async (codigo) => {
      await abrir();
      await fechar(codigo);
      await vi.advanceTimersByTimeAsync(120_000);
      expect(sessao.sockets).toHaveLength(1);
      expect(sessao.apagar).not.toHaveBeenCalled();
    },
  );

  it('ignora eventos de uma conexão substituída', async () => {
    await abrir();
    const antigo = sessao.ultimo;
    await whatsapp.reconectar();
    antigo.ev.emit('connection.update', { connection: 'open' });
    expect(whatsapp.status().estado).toBe('conectando');
  });

  it('pedidos simultâneos deixam uma só conexão viva', async () => {
    await Promise.all([whatsapp.reconectar(), whatsapp.reconectar()]);
    const vivos = sessao.sockets.filter((s) => !s.end.mock.calls.length);
    expect(vivos).toHaveLength(1);
  });

  it('desparear avisa o WhatsApp e apaga a sessão', async () => {
    await abrir();
    await whatsapp.desparear();
    expect(sessao.ultimo.logout).toHaveBeenCalled();
    expect(sessao.apagar).toHaveBeenCalled();
    expect(whatsapp.status().estado).toBe('desconectado');
  });

  it('envia para o identificador que o WhatsApp devolve', async () => {
    await abrir();
    await whatsapp.enviar('+5511988887777', 'oi');
    expect(sessao.ultimo.sendMessage).toHaveBeenCalledWith('x@jid', {
      text: 'oi',
    });
  });

  it('recusa envio sem conexão ou para número sem WhatsApp', async () => {
    await expect(whatsapp.enviar('+5511988887777', 'oi')).rejects.toThrow(
      WhatsAppIndisponivel,
    );
    await abrir();
    sessao.ultimo.onWhatsApp.mockResolvedValue([]);
    await expect(whatsapp.enviar('+5511988887777', 'oi')).rejects.toThrow(
      NumeroSemWhatsApp,
    );
    expect(sessao.ultimo.sendMessage).not.toHaveBeenCalled();
  });
});
