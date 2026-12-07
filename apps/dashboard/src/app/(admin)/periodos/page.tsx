"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorMessage } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useApi } from "@/lib/api";
import { DIAS, formatarData, PUBLICOS, type Periodo } from "@/lib/types";
import { PeriodoForm } from "./periodo-form";

export default function PeriodosPage() {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const { data, error } = useApi<Periodo[]>("/periodos");

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Períodos</h1>
        <Dialog open={aberto} onOpenChange={setAberto}>
          <DialogTrigger asChild>
            <Button>Novo período</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Novo período</DialogTitle>
              <DialogDescription>
                Ele nasce inativo. Cadastre os templates para poder ativar.
              </DialogDescription>
            </DialogHeader>
            <PeriodoForm onSaved={({ id }) => router.push(`/periodos/${id}`)} />
          </DialogContent>
        </Dialog>
      </div>

      <ErrorMessage>{error}</ErrorMessage>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nome</TableHead>
            <TableHead>Datas</TableHead>
            <TableHead>Horário</TableHead>
            <TableHead>Público</TableHead>
            <TableHead>Templates</TableHead>
            <TableHead>Situação</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data?.map((periodo) => (
            <TableRow key={periodo.id}>
              <TableCell>
                <Link
                  href={`/periodos/${periodo.id}`}
                  className="font-medium underline underline-offset-4"
                >
                  {periodo.nome}
                </Link>
              </TableCell>
              <TableCell>
                {formatarData(periodo.dataInicio)} a{" "}
                {formatarData(periodo.dataFim)}
              </TableCell>
              <TableCell>
                {periodo.horaInicio}–{periodo.horaFim}
                <span className="block text-xs text-muted-foreground">
                  {periodo.diasSemana.map((dia) => DIAS[dia]).join(", ")}
                </span>
              </TableCell>
              <TableCell>{PUBLICOS[periodo.publico]}</TableCell>
              <TableCell>{periodo.templates.length}</TableCell>
              <TableCell>
                <Badge variant={periodo.ativo ? "default" : "secondary"}>
                  {periodo.ativo ? "Ativo" : "Inativo"}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
          {!data?.length && (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground">
                {data ? "Nenhum período cadastrado." : "Carregando…"}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </>
  );
}
