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
import { DIAS, PUBLICOS, type Periodo } from "@/lib/types";

const schema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome"),
    publico: z.enum(["todos", "bolsistas", "nao_bolsistas"]),
    dataInicio: z.string().min(1, "Informe a data"),
    dataFim: z.string().min(1, "Informe a data"),
    horaInicio: z.string().min(1, "Informe a hora"),
    horaFim: z.string().min(1, "Informe a hora"),
    // Checkboxes entregam texto.
    diasSemana: z.array(z.string()).min(1, "Escolha ao menos um dia"),
  })
  .refine((p) => p.dataFim >= p.dataInicio, {
    path: ["dataFim"],
    message: "Antes da data inicial",
  })
  .refine((p) => p.horaFim > p.horaInicio, {
    path: ["horaFim"],
    message: "Deve ser depois da hora inicial",
  });

export function PeriodoForm({
  periodo,
  onSaved,
}: {
  periodo?: Periodo;
  onSaved: (periodo: Periodo) => void;
}) {
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      nome: periodo?.nome ?? "",
      publico: periodo?.publico ?? "todos",
      dataInicio: periodo?.dataInicio ?? "",
      dataFim: periodo?.dataFim ?? "",
      horaInicio: periodo?.horaInicio ?? "08:00",
      horaFim: periodo?.horaFim ?? "18:00",
      diasSemana: (periodo?.diasSemana ?? [1, 2, 3, 4, 5]).map(String),
    },
  });

  const salvar = handleSubmit(async (values) => {
    setError("");
    const body = { ...values, diasSemana: values.diasSemana.map(Number) };
    try {
      onSaved(
        await (periodo
          ? api<Periodo>(`/periodos/${periodo.id}`, "PATCH", body)
          : api<Periodo>("/periodos", "POST", body)),
      );
    } catch (e) {
      setError(mensagemDeErro(e));
    }
  });

  return (
    <form onSubmit={salvar} className="space-y-3" noValidate>
      <Field label="Nome" error={errors.nome?.message}>
        <Input {...register("nome")} />
      </Field>
      <Field label="Público">
        <NativeSelect {...register("publico")} className="w-full">
          {Object.entries(PUBLICOS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data inicial" error={errors.dataInicio?.message}>
          <Input type="date" {...register("dataInicio")} />
        </Field>
        <Field label="Data final" error={errors.dataFim?.message}>
          <Input type="date" {...register("dataFim")} />
        </Field>
        <Field label="Hora inicial" error={errors.horaInicio?.message}>
          <Input type="time" {...register("horaInicio")} />
        </Field>
        <Field label="Hora final" error={errors.horaFim?.message}>
          <Input type="time" {...register("horaFim")} />
        </Field>
      </div>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Dias da semana</legend>
        <div className="flex flex-wrap gap-3 text-sm">
          {DIAS.map((dia, index) => (
            <label key={dia} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                value={String(index)}
                className="size-4 accent-primary"
                {...register("diasSemana")}
              />
              {dia}
            </label>
          ))}
        </div>
        <ErrorMessage>{errors.diasSemana?.message}</ErrorMessage>
      </fieldset>
      <ErrorMessage>{error}</ErrorMessage>
      <Button type="submit" disabled={isSubmitting}>
        Salvar
      </Button>
    </form>
  );
}
