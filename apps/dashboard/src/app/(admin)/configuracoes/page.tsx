"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ErrorMessage, Field } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, mensagemDeErro, useApi } from "@/lib/api";
import type { Configuracao } from "@/lib/types";

const inteiro = (min: number, max: number) =>
  z
    .number("Informe um número")
    .int("Use um número inteiro")
    .min(min, `Mínimo ${min}`)
    .max(max, `Máximo ${max}`);

const schema = z
  .object({
    maxEnviosDiaPadrao: inteiro(1, 10),
    fusoHorario: z.string().min(1, "Informe o fuso"),
    intervaloMinS: inteiro(1, 600),
    intervaloMaxS: inteiro(1, 600),
  })
  .refine((c) => c.intervaloMaxS >= c.intervaloMinS, {
    path: ["intervaloMaxS"],
    message: "Menor que o intervalo mínimo",
  });

function ConfiguracaoForm({ inicial }: { inicial: Configuracao }) {
  const [status, setStatus] = useState({ error: "", ok: false });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: inicial });

  const salvar = handleSubmit(async (values) => {
    setStatus({ error: "", ok: false });
    try {
      await api("/configuracoes", "PUT", values);
      setStatus({ error: "", ok: true });
    } catch (e) {
      setStatus({ error: mensagemDeErro(e), ok: false });
    }
  });

  const numero = { valueAsNumber: true };

  return (
    <form onSubmit={salvar} className="max-w-sm space-y-3" noValidate>
      <Field
        label="Envios por dia por contato (padrão)"
        error={errors.maxEnviosDiaPadrao?.message}
        hint="Cada contato pode ter um limite próprio."
      >
        <Input type="number" {...register("maxEnviosDiaPadrao", numero)} />
      </Field>
      <Field label="Fuso horário" error={errors.fusoHorario?.message}>
        <Input list="fusos" {...register("fusoHorario")} />
        <datalist id="fusos">
          {Intl.supportedValuesOf("timeZone").map((fuso) => (
            <option key={fuso} value={fuso} />
          ))}
        </datalist>
      </Field>
      <Field
        label="Intervalo mínimo entre envios (segundos)"
        error={errors.intervaloMinS?.message}
      >
        <Input type="number" {...register("intervaloMinS", numero)} />
      </Field>
      <Field
        label="Intervalo máximo entre envios (segundos)"
        error={errors.intervaloMaxS?.message}
      >
        <Input type="number" {...register("intervaloMaxS", numero)} />
      </Field>
      <ErrorMessage>{status.error}</ErrorMessage>
      {status.ok && (
        <p role="status" className="text-sm text-muted-foreground">
          Configurações salvas.
        </p>
      )}
      <Button type="submit" disabled={isSubmitting}>
        Salvar
      </Button>
    </form>
  );
}

export default function ConfiguracoesPage() {
  const { data, error } = useApi<Configuracao>("/configuracoes");

  return (
    <>
      <h1 className="text-2xl font-semibold">Configurações</h1>
      <ErrorMessage>{error}</ErrorMessage>
      {data ? <ConfiguracaoForm inicial={data} /> : !error && <p>Carregando…</p>}
    </>
  );
}
