export type EstadoWhatsApp =
  'desconectado' | 'conectando' | 'aguardando_qr' | 'conectado';

export interface StatusWhatsApp {
  estado: EstadoWhatsApp;
  /** Número pareado, quando conectado. */
  numero: string | null;
  /** Imagem (data URL) do QR code, enquanto aguarda o pareamento. */
  qr: string | null;
  /** Por que está desconectado, quando há algo a explicar. */
  motivo: string | null;
}

export class WhatsAppIndisponivel extends Error {
  constructor() {
    super('O WhatsApp não está conectado.');
  }
}

export class NumeroSemWhatsApp extends Error {
  constructor() {
    super('Este número não tem WhatsApp.');
  }
}

/**
 * Isola o envio: trocar para a API oficial é escrever outra implementação.
 * Classe abstrata para servir de token de injeção.
 */
export abstract class WhatsAppProvider {
  abstract status(): StatusWhatsApp;
  /** Conecta, ou derruba a conexão atual e conecta de novo. */
  abstract reconectar(): Promise<void>;
  /** Encerra a sessão; será preciso ler um novo QR code. */
  abstract desparear(): Promise<void>;
  /** `telefone` em E.164. */
  abstract enviar(telefone: string, texto: string): Promise<void>;
}
