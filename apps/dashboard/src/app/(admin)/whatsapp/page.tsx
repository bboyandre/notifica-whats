"use client";

import Image from "next/image";
import { useEffect, useState, type SubmitEvent } from "react";
import { ErrorMessage, Field } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, mensagemDeErro, useApi } from "@/lib/api";

interface Status {
  estado: "desconectado" | "conectando" | "aguardando_qr" | "conectado";
  numero: string | null;
  qr: string | null;
  motivo: string | null;
}

const ESTADOS: Record<Status["estado"], string> = {
  desconectado: "Desconectado",
  conectando: "Conectando…",
  aguardando_qr: "Aguardando leitura do QR code",
  conectado: "Conectado",
};

function Conexao({
  status,
  onChange,
}: {
  status: Status;
  onChange: () => void;
}) {
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const { estado, numero, qr, motivo } = status;

  async function executar(rota: "reconnect" | "logout") {
    setError("");
    setEnviando(true);
    try {
      await api(`/whatsapp/${rota}`, "POST");
      onChange();
    } catch (e) {
      setError(mensagemDeErro(e));
    }
    setEnviando(false);
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant={estado === "conectado" ? "default" : "secondary"}>
          {ESTADOS[estado]}
        </Badge>
        {numero && <span className="text-sm">{numero}</span>}
      </div>
      {motivo && <p className="text-sm text-destructive">{motivo}</p>}

      {qr && (
        <div className="space-y-2">
          <Image
            src={qr}
            alt="QR code para parear o WhatsApp"
            width={320}
            height={320}
            unoptimized
            className="rounded-md border"
          />
          <ol className="list-inside list-decimal text-sm">
            <li>Abra o WhatsApp no celular do chip dedicado.</li>
            <li>Toque em Aparelhos conectados → Conectar um aparelho.</li>
            <li>Aponte a câmera para o código acima.</li>
          </ol>
        </div>
      )}

      {estado !== "conectado" && (
        <p className="max-w-md text-sm text-muted-foreground">
          Use um chip dedicado, nunca o número pessoal: a integração não é
          oficial e o WhatsApp pode banir o número.
        </p>
      )}

      <ErrorMessage>{error}</ErrorMessage>
      <div className="flex gap-2">
        {estado !== "aguardando_qr" && (
          <Button
            variant={estado === "conectado" ? "outline" : "default"}
            disabled={enviando}
            onClick={() => executar("reconnect")}
          >
            {estado === "desconectado" ? "Conectar" : "Reconectar"}
          </Button>
        )}
        <Button
          variant="ghost"
          disabled={enviando}
          onClick={() => {
            // Sem número pareado ainda, não há o que confirmar.
            if (
              estado === "aguardando_qr" ||
              window.confirm(
                "Desparear o número? Será preciso ler um novo QR code.",
              )
            ) {
              executar("logout");
            }
          }}
        >
          {estado === "aguardando_qr" ? "Cancelar" : "Desparear"}
        </Button>
      </div>
    </section>
  );
}

function EnvioDeTeste({ conectado }: { conectado: boolean }) {
  const [resultado, setResultado] = useState({ error: "", ok: false });
  const [enviando, setEnviando] = useState(false);

  async function enviar(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setResultado({ error: "", ok: false });
    setEnviando(true);
    try {
      await api("/whatsapp/test", "POST", body);
      setResultado({ error: "", ok: true });
    } catch (e) {
      setResultado({ error: mensagemDeErro(e), ok: false });
    }
    setEnviando(false);
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <h2 className="text-lg font-semibold">Envio de teste</h2>
      <Field label="Telefone" hint="Com DDD. Use um número seu.">
        <Input name="telefone" inputMode="tel" required />
      </Field>
      <Field label="Mensagem">
        <Textarea
          name="mensagem"
          required
          maxLength={1000}
          defaultValue="Mensagem de teste do Notifica Whats."
        />
      </Field>
      <ErrorMessage>{resultado.error}</ErrorMessage>
      {resultado.ok && (
        <p role="status" className="text-sm text-muted-foreground">
          Mensagem enviada. Confira no celular de destino.
        </p>
      )}
      <Button type="submit" disabled={!conectado || enviando}>
        {enviando ? "Enviando…" : "Enviar teste"}
      </Button>
      {!conectado && (
        <p className="text-sm text-muted-foreground">
          Conecte o WhatsApp para enviar.
        </p>
      )}
    </form>
  );
}

export default function WhatsAppPage() {
  const { data, error, reload } = useApi<Status>("/whatsapp/status");
  const conectado = data?.estado === "conectado";

  // O QR code e o estado mudam sozinhos no servidor.
  useEffect(() => {
    const timer = setInterval(reload, conectado ? 10_000 : 2_000);
    return () => clearInterval(timer);
  }, [conectado, reload]);

  return (
    <>
      <h1 className="text-2xl font-semibold">WhatsApp</h1>
      <ErrorMessage>{error}</ErrorMessage>
      {data ? (
        <div className="grid gap-8 md:grid-cols-2">
          <Conexao status={data} onChange={reload} />
          <EnvioDeTeste conectado={conectado} />
        </div>
      ) : (
        !error && <p>Carregando…</p>
      )}
    </>
  );
}
