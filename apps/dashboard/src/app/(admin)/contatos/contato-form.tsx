"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ErrorMessage, Field } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { api, mensagemDeErro } from "@/lib/api";
import { TIPOS, type Contato } from "@/lib/types";

// A API é quem valida de verdade (telefone, duplicidade etc.).
const schema = z.object({
  nome: z.string().trim().min(1, "Informe o nome"),
  telefone: z.string().trim().min(1, "Informe o telefone"),
  endereco: z.string(),
  tipo: z.enum(["bolsista", "nao_bolsista"]),
  maxEnviosDia: z.string().regex(/^([1-9]|10)?$/, "De 1 a 10, ou vazio"),
});

export function ContatoForm({
  contato,
  onSaved,
}: {
  contato?: Contato;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      nome: contato?.nome ?? "",
      telefone: contato?.telefone ?? "",
      endereco: contato?.endereco ?? "",
      tipo: contato?.tipo ?? "nao_bolsista",
      maxEnviosDia: contato?.maxEnviosDia?.toString() ?? "",
    },
  });

  const salvar = handleSubmit(async (values) => {
    setError("");
    const body = {
      ...values,
      maxEnviosDia: values.maxEnviosDia ? Number(values.maxEnviosDia) : null,
    };
    try {
      await (contato
        ? api(`/contatos/${contato.id}`, "PATCH", body)
        : api("/contatos", "POST", body));
      onSaved();
    } catch (e) {
      setError(mensagemDeErro(e));
    }
  });

  return (
    <form onSubmit={salvar} className="space-y-3" noValidate>
      <Field label="Nome" error={errors.nome?.message}>
        <Input {...register("nome")} />
      </Field>
      <Field
        label="Telefone"
        error={errors.telefone?.message}
        hint="Com DDD. Sem o código do país, assume Brasil (+55)."
      >
        <Input {...register("telefone")} inputMode="tel" />
      </Field>
      <Field label="Endereço" error={errors.endereco?.message}>
        <Input {...register("endereco")} />
      </Field>
      <Field label="Tipo">
        <NativeSelect {...register("tipo")} className="w-full">
          {Object.entries(TIPOS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field
        label="Máximo de envios por dia"
        error={errors.maxEnviosDia?.message}
        hint="Vazio usa o padrão das configurações."
      >
        <Input {...register("maxEnviosDia")} inputMode="numeric" />
      </Field>
      <ErrorMessage>{error}</ErrorMessage>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        Salvar
      </Button>
    </form>
  );
}
