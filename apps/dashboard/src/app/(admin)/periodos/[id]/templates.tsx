"use client";

import { useState } from "react";
import { ErrorMessage } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { api, mensagemDeErro, useApi } from "@/lib/api";
import type { Configuracao, Periodo, Template } from "@/lib/types";

const MIN_ATIVOS = 3;
const MAXIMO = 5;

function TemplateCard({
  url,
  template,
  onChange,
}: {
  url: string;
  /** Ausente no cartão de um template novo. */
  template?: Template;
  onChange: () => void;
}) {
  const [texto, setTexto] = useState(template?.texto ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const alterado = texto.trim() !== (template?.texto ?? "");

  async function executar(acao: () => Promise<unknown>) {
    setError("");
    setSaving(true);
    try {
      await acao();
      if (!template) setTexto("");
      onChange();
    } catch (e) {
      setError(mensagemDeErro(e));
    }
    setSaving(false);
  }

  return (
    <Card>
      <CardContent className="space-y-2">
        <Textarea
          aria-label={template ? "Mensagem do template" : "Novo template"}
          placeholder="Ex.: Olá {nome}, lembrete sobre {periodo}."
          maxLength={1000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <ErrorMessage>{error}</ErrorMessage>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            disabled={saving || !alterado || !texto.trim()}
            onClick={() =>
              executar(async () => {
                await (template
                  ? api(`${url}/${template.id}`, "PATCH", { texto })
                  : api(url, "POST", { texto }));
              })
            }
          >
            {template ? "Salvar" : "Adicionar"}
          </Button>
          {template && (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() =>
                  executar(() =>
                    api(`${url}/${template.id}`, "PATCH", {
                      ativo: !template.ativo,
                    }),
                  )
                }
              >
                {template.ativo ? "Desativar" : "Reativar"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={saving}
                onClick={() => {
                  if (window.confirm("Apagar este template?")) {
                    executar(() => api(`${url}/${template.id}`, "DELETE"));
                  }
                }}
              >
                Apagar
              </Button>
              {!template.ativo && (
                <Badge variant="secondary" className="ml-auto">
                  Inativo
                </Badge>
              )}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function Templates({
  periodo,
  onChange,
}: {
  periodo: Periodo;
  onChange: () => void;
}) {
  const url = `/periodos/${periodo.id}/templates`;
  const { data: config } = useApi<Configuracao>("/configuracoes");
  const ativos = periodo.templates.filter((t) => t.ativo).length;
  const recomendado = config
    ? Math.min(MAXIMO, config.maxEnviosDiaPadrao + 2)
    : 0;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">
          Templates ({periodo.templates.length}/{MAXIMO})
        </h2>
        <p className="text-sm text-muted-foreground">
          {ativos} ativo(s), mínimo de {MIN_ATIVOS} para ativar o período.
          Variáveis aceitas: {"{nome}"}, {"{periodo}"} e {"{data}"}.
        </p>
        {ativos >= MIN_ATIVOS && ativos < recomendado && (
          <p className="text-sm text-muted-foreground">
            Recomendado: {recomendado} templates ativos, para não repetir texto
            no mesmo dia.
          </p>
        )}
      </div>
      {periodo.templates.map((template) => (
        <TemplateCard
          key={template.id}
          url={url}
          template={template}
          onChange={onChange}
        />
      ))}
      {periodo.templates.length < MAXIMO && (
        <TemplateCard url={url} onChange={onChange} />
      )}
    </section>
  );
}
