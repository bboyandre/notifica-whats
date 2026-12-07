"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorMessage } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, mensagemDeErro, useApi } from "@/lib/api";
import type { Periodo } from "@/lib/types";
import { PeriodoForm } from "../periodo-form";
import { Templates } from "./templates";

export default function PeriodoPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: periodo, error, reload } = useApi<Periodo>(`/periodos/${id}`);
  const [erroAcao, setErroAcao] = useState("");
  const [salvo, setSalvo] = useState(false);

  async function executar(acao: () => Promise<unknown>) {
    setErroAcao("");
    try {
      await acao();
    } catch (e) {
      setErroAcao(mensagemDeErro(e));
    }
  }

  const voltar = (
    <Link href="/periodos" className="text-sm underline underline-offset-4">
      ← Períodos
    </Link>
  );

  if (!periodo) {
    return (
      <>
        {voltar}
        {error ? <ErrorMessage>{error}</ErrorMessage> : <p>Carregando…</p>}
      </>
    );
  }

  return (
    <>
      {voltar}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{periodo.nome}</h1>
        <Badge variant={periodo.ativo ? "default" : "secondary"}>
          {periodo.ativo ? "Ativo" : "Inativo"}
        </Badge>
        <div className="ml-auto flex gap-2">
          <Button
            variant={periodo.ativo ? "outline" : "default"}
            onClick={() =>
              executar(async () => {
                await api(`/periodos/${id}`, "PATCH", {
                  ativo: !periodo.ativo,
                });
                reload();
              })
            }
          >
            {periodo.ativo ? "Desativar" : "Ativar"}
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              if (window.confirm("Apagar o período e seus templates?")) {
                executar(async () => {
                  await api(`/periodos/${id}`, "DELETE");
                  router.push("/periodos");
                });
              }
            }}
          >
            Apagar
          </Button>
        </div>
      </div>
      <ErrorMessage>{error ?? erroAcao}</ErrorMessage>

      <div className="grid gap-8 md:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Quando e para quem</h2>
          <PeriodoForm
            periodo={periodo}
            onSaved={() => {
              setSalvo(true);
              reload();
            }}
          />
          {salvo && (
            <p role="status" className="text-sm text-muted-foreground">
              Alterações salvas.
            </p>
          )}
        </section>
        <Templates periodo={periodo} onChange={reload} />
      </div>
    </>
  );
}
