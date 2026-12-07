"use client";

import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ErrorMessage } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, mensagemDeErro, useApi } from "@/lib/api";
import { TIPOS, type Contato } from "@/lib/types";
import { ContatoForm } from "./contato-form";
import { ImportarCsv } from "./importar-csv";

const POR_PAGINA = 20;
const SEM_CONTATOS: Contato[] = [];
const features = tableFeatures({});
const column = createColumnHelper<typeof features, Contato>();

export default function ContatosPage() {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState({ busca: "", tipo: "", ativo: "true" });
  const [pagina, setPagina] = useState(1);
  // "novo" abre o formulário vazio.
  const [editando, setEditando] = useState<Contato | "novo">();
  const [erroAcao, setErroAcao] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setFiltro((atual) =>
        atual.busca === busca ? atual : { ...atual, busca },
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [busca]);

  const filtros = new URLSearchParams(
    Object.entries(filtro).filter(([, valor]) => valor),
  );
  const query = new URLSearchParams(filtros);
  query.set("pagina", String(pagina));
  query.set("porPagina", String(POR_PAGINA));
  const { data, error, reload } = useApi<{ itens: Contato[]; total: number }>(
    `/contatos?${query}`,
  );
  const paginas = Math.max(1, Math.ceil((data?.total ?? 0) / POR_PAGINA));
  // Volta uma página se a atual ficou vazia (filtro ou desativação).
  if (data && pagina > paginas) setPagina(paginas);

  const alternarAtivo = useCallback(
    async ({ id, ativo }: Contato) => {
      setErroAcao("");
      try {
        await api(`/contatos/${id}`, "PATCH", { ativo: !ativo });
        reload();
      } catch (e) {
        setErroAcao(mensagemDeErro(e));
      }
    },
    [reload],
  );

  const columns = useMemo(
    () =>
      column.columns([
        column.accessor("nome", { header: "Nome" }),
        column.accessor("telefone", { header: "Telefone" }),
        column.accessor("tipo", {
          header: "Tipo",
          cell: (info) => TIPOS[info.getValue()],
        }),
        column.accessor("maxEnviosDia", {
          header: "Envios/dia",
          cell: (info) => info.getValue() ?? "Padrão",
        }),
        column.accessor("ativo", {
          header: "Situação",
          cell: (info) => (
            <Badge variant={info.getValue() ? "default" : "secondary"}>
              {info.getValue() ? "Ativo" : "Inativo"}
            </Badge>
          ),
        }),
        column.display({
          id: "acoes",
          cell: ({ row }) => (
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditando(row.original)}
              >
                Editar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => alternarAtivo(row.original)}
              >
                {row.original.ativo ? "Desativar" : "Reativar"}
              </Button>
            </div>
          ),
        }),
      ]),
    [alternarAtivo],
  );

  const table = useTable({
    features,
    columns,
    data: data?.itens ?? SEM_CONTATOS,
  });

  function filtrar(campo: "tipo" | "ativo", valor: string) {
    setFiltro((atual) => ({ ...atual, [campo]: valor }));
    setPagina(1);
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Contatos</h1>
        <div className="flex flex-wrap justify-end gap-2">
          <ImportarCsv onImported={reload} />
          <Button variant="outline" asChild>
            <a href={`/api/contatos/export.csv?${filtros}`} download>
              Exportar CSV
            </a>
          </Button>
          <Button onClick={() => setEditando("novo")}>Novo contato</Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Buscar por nome ou telefone"
          placeholder="Buscar por nome ou telefone"
          className="max-w-xs"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setPagina(1);
          }}
        />
        <NativeSelect
          aria-label="Tipo"
          value={filtro.tipo}
          onChange={(e) => filtrar("tipo", e.target.value)}
        >
          <option value="">Todos os tipos</option>
          {Object.entries(TIPOS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Situação"
          value={filtro.ativo}
          onChange={(e) => filtrar("ativo", e.target.value)}
        >
          <option value="true">Ativos</option>
          <option value="false">Inativos</option>
          <option value="">Ativos e inativos</option>
        </NativeSelect>
      </div>

      <ErrorMessage>{error ?? erroAcao}</ErrorMessage>

      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => (
                <TableHead key={header.id}>
                  <table.FlexRender header={header} />
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getAllCells().map((cell) => (
                <TableCell key={cell.id}>
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
          {!data?.itens.length && (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="text-center text-muted-foreground"
              >
                {data ? "Nenhum contato encontrado." : "Carregando…"}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          {data?.total ?? 0} contato(s) · página {pagina} de {paginas}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pagina <= 1}
            onClick={() => setPagina(pagina - 1)}
          >
            Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={pagina >= paginas}
            onClick={() => setPagina(pagina + 1)}
          >
            Próxima
          </Button>
        </div>
      </div>

      <Dialog
        open={!!editando}
        onOpenChange={(open) => !open && setEditando(undefined)}
      >
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>
              {editando === "novo" ? "Novo contato" : "Editar contato"}
            </DialogTitle>
          </DialogHeader>
          {editando && (
            <ContatoForm
              contato={editando === "novo" ? undefined : editando}
              onSaved={() => {
                setEditando(undefined);
                reload();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
