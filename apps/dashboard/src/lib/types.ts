export type TipoContato = "bolsista" | "nao_bolsista";
export type Publico = "todos" | "bolsistas" | "nao_bolsistas";

export interface Contato {
  id: number;
  nome: string;
  telefone: string;
  endereco: string | null;
  tipo: TipoContato;
  ativo: boolean;
  maxEnviosDia: number | null;
}

export interface Template {
  id: number;
  texto: string;
  ativo: boolean;
}

export interface Periodo {
  id: number;
  nome: string;
  dataInicio: string;
  dataFim: string;
  horaInicio: string;
  horaFim: string;
  diasSemana: number[];
  publico: Publico;
  ativo: boolean;
  templates: Template[];
}

export interface Configuracao {
  maxEnviosDiaPadrao: number;
  fusoHorario: string;
  intervaloMinS: number;
  intervaloMaxS: number;
}

export const TIPOS: Record<TipoContato, string> = {
  bolsista: "Bolsista",
  nao_bolsista: "Não bolsista",
};

export const PUBLICOS: Record<Publico, string> = {
  todos: "Todos",
  bolsistas: "Só bolsistas",
  nao_bolsistas: "Só não bolsistas",
};

export const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export const formatarData = (iso: string) =>
  iso.split("-").reverse().join("/");
