"use client";

import { useState, type ChangeEvent } from "react";
import { ErrorMessage } from "@/components/form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, mensagemDeErro } from "@/lib/api";
import { TIPOS, type TipoContato } from "@/lib/types";

const TAMANHO_MAXIMO = 2 * 1024 * 1024;

interface Erros {
  rejeitados: number;
  erros: { linha: number; motivo: string }[];
  colunasIgnoradas: string[];
  csvRejeitados: string | null;
}

interface Previa extends Erros {
  criar: number;
  atualizar: number;
  reativar: number;
  amostra: {
    linha: number;
    nome: string;
    telefone: string;
    tipo: TipoContato;
    ativo?: boolean;
    acao: "criar" | "atualizar";
  }[];
}

interface Resultado extends Erros {
  criados: number;
  atualizados: number;
  reativados: number;
}

function baixar(nome: string, conteudo: string) {
  const url = URL.createObjectURL(
    new Blob([conteudo], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  link.click();
  URL.revokeObjectURL(url);
}

function Rejeitadas({ dados }: { dados: Erros }) {
  return (
    <>
      {dados.colunasIgnoradas.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Colunas ignoradas: {dados.colunasIgnoradas.join(", ")}
        </p>
      )}
      {dados.rejeitados > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-destructive">
            {dados.rejeitados} linha(s) rejeitada(s)
          </p>
          <ul className="max-h-32 overflow-y-auto text-sm">
            {dados.erros.map(({ linha, motivo }) => (
              <li key={linha}>
                Linha {linha}: {motivo}
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              baixar("contatos-rejeitados.csv", dados.csvRejeitados!)
            }
          >
            Baixar linhas rejeitadas
          </Button>
        </div>
      )}
    </>
  );
}

function Importacao({ onImported }: { onImported: () => void }) {
  const [arquivo, setArquivo] = useState<File>();
  const [previa, setPrevia] = useState<Previa>();
  const [resultado, setResultado] = useState<Resultado>();
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar<T>(rota: "preview" | "confirm", file: File) {
    const form = new FormData();
    form.set("arquivo", file);
    setError("");
    setEnviando(true);
    try {
      return await api<T>(`/contatos/import/${rota}`, "POST", form);
    } catch (e) {
      setError(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  async function escolher(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setPrevia(undefined);
    setArquivo(file);
    if (file.size > TAMANHO_MAXIMO) {
      setError("O arquivo passa de 2 MB.");
      return;
    }
    setPrevia(await enviar<Previa>("preview", file));
  }

  async function confirmar() {
    const dados = await enviar<Resultado>("confirm", arquivo!);
    if (!dados) return;
    setResultado(dados);
    onImported();
  }

  if (resultado) {
    return (
      <div className="min-w-0 space-y-3">
        <p role="status">
          Importação concluída: {resultado.criados} criado(s),{" "}
          {resultado.atualizados} atualizado(s)
          {resultado.reativados > 0 &&
            ` (${resultado.reativados} reativado(s))`}
          .
        </p>
        <Rejeitadas dados={resultado} />
      </div>
    );
  }

  const total = previa ? previa.criar + previa.atualizar : 0;

  return (
    <div className="min-w-0 space-y-3">
      <Input
        type="file"
        accept=".csv,text/csv"
        aria-label="Arquivo CSV"
        disabled={enviando}
        // Limpar ao abrir permite reenviar o mesmo arquivo já corrigido.
        onClick={(event) => (event.currentTarget.value = "")}
        onChange={escolher}
      />
      <ErrorMessage>{error}</ErrorMessage>

      {previa && (
        <>
          <p className="text-sm">
            <strong>{previa.criar}</strong> a criar ·{" "}
            <strong>{previa.atualizar}</strong> a atualizar
          </p>
          {previa.reativar > 0 && (
            <p className="text-sm font-medium text-destructive">
              Atenção: {previa.reativar} contato(s) inativo(s) serão
              reativados. Confirme que aceitam receber mensagens.
            </p>
          )}
          {previa.amostra.length > 0 && (
            <div className="max-h-56 overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Telefone</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previa.amostra.map((linha) => (
                    <TableRow key={linha.linha}>
                      <TableCell>{linha.nome}</TableCell>
                      <TableCell>{linha.telefone}</TableCell>
                      <TableCell>{TIPOS[linha.tipo]}</TableCell>
                      <TableCell>
                        {linha.acao === "criar" ? "Criar" : "Atualizar"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {total > previa.amostra.length && (
            <p className="text-xs text-muted-foreground">
              Mostrando as primeiras {previa.amostra.length} linhas válidas.
            </p>
          )}
          <Rejeitadas dados={previa} />
          <Button
            className="w-full"
            disabled={enviando || total === 0}
            onClick={confirmar}
          >
            {enviando ? "Importando…" : `Importar ${total} contato(s)`}
          </Button>
        </>
      )}
    </div>
  );
}

export function ImportarCsv({ onImported }: { onImported: () => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Importar CSV</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar contatos</DialogTitle>
          <DialogDescription>
            Colunas: nome, telefone, endereco, tipo (bolsista ou nao_bolsista)
            e ativo (sim ou nao). Contatos com o mesmo telefone são
            atualizados; células vazias mantêm o valor atual. Até 2 MB, em
            UTF-8.
          </DialogDescription>
        </DialogHeader>
        {/* Fechar o diálogo descarta o estado da importação. */}
        <Importacao onImported={onImported} />
      </DialogContent>
    </Dialog>
  );
}
