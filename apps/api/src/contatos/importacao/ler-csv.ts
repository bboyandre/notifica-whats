import { BadRequestException } from '@nestjs/common';
import { CsvError, parse } from 'csv-parse/sync';
import { protegerFormula } from '../../csv/csv.js';
import { normalizarTelefone } from '../telefone.js';

export const COLUNAS = [
  'nome',
  'telefone',
  'endereco',
  'tipo',
  'ativo',
] as const;
const OBRIGATORIAS: Coluna[] = ['nome', 'telefone', 'tipo'];
export const MAX_LINHAS = 10_000;

type Coluna = (typeof COLUNAS)[number];
export type Valores = Record<Coluna, string>;

export interface LinhaValida {
  linha: number;
  nome: string;
  telefone: string;
  tipo: 'bolsista' | 'nao_bolsista';
  /** Ausentes quando a célula está vazia: o valor atual é mantido. */
  endereco?: string;
  ativo?: boolean;
}

export interface LinhaRejeitada {
  linha: number;
  motivo: string;
  valores: Valores;
}

const ATIVO: Record<string, boolean> = {
  sim: true,
  true: true,
  verdadeiro: true,
  '1': true,
  nao: false,
  false: false,
  falso: false,
  '0': false,
};

const simplificar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();

function decodificar(arquivo: Buffer) {
  let texto: string;
  try {
    // O TextDecoder já descarta o BOM.
    texto = new TextDecoder('utf-8', { fatal: true }).decode(arquivo);
  } catch {
    throw new BadRequestException(
      'O arquivo não está em UTF-8. No Excel, salve como "CSV UTF-8".',
    );
  }
  if (texto.includes('\0')) {
    throw new BadRequestException('O arquivo não é um CSV de texto.');
  }
  return texto;
}

function separarRegistros(texto: string) {
  const cabecalho = texto.split(/\r?\n/, 1)[0];
  const contar = (c: string) => cabecalho.split(c).length;
  try {
    return parse(texto, {
      delimiter: contar(';') > contar(',') ? ';' : ',',
      info: true,
      trim: true,
      relax_column_count: true,
      skip_empty_lines: true,
      skip_records_with_empty_values: true,
    }) as unknown as { record: string[]; info: { lines: number } }[];
  } catch (error) {
    if (!(error instanceof CsvError)) throw error;
    throw new BadRequestException(
      `CSV mal formado perto da linha ${String(error.lines)}. Verifique as aspas.`,
    );
  }
}

function validar(
  linha: number,
  valores: Valores,
): LinhaValida | LinhaRejeitada {
  const erros: string[] = [];

  const { nome, endereco } = valores;
  if (!nome) erros.push('Nome obrigatório');
  if (nome.length > 120) erros.push('Nome com mais de 120 caracteres');
  if (endereco.length > 200) erros.push('Endereço com mais de 200 caracteres');

  // A exportação põe um apóstrofo antes do "+".
  const telefone = normalizarTelefone(valores.telefone.replace(/^'/, ''));
  if (!telefone) erros.push('Telefone inválido');

  const tipo = valores.tipo.toLowerCase();
  if (tipo !== 'bolsista' && tipo !== 'nao_bolsista') {
    erros.push('Tipo deve ser "bolsista" ou "nao_bolsista"');
  }

  const ativo = ATIVO[simplificar(valores.ativo)];
  if (valores.ativo && ativo === undefined) {
    erros.push('Ativo deve ser "sim", "nao" ou vazio');
  }

  if (erros.length) return { linha, motivo: erros.join('; '), valores };
  return {
    linha,
    nome: protegerFormula(nome),
    telefone: telefone!,
    tipo: tipo as LinhaValida['tipo'],
    endereco: endereco ? protegerFormula(endereco) : undefined,
    ativo,
  };
}

export function lerCsv(arquivo: Buffer) {
  const [cabecalho, ...registros] = separarRegistros(decodificar(arquivo));
  if (!cabecalho) throw new BadRequestException('O arquivo está vazio.');

  const nomes = cabecalho.record.map(simplificar);
  const faltando = OBRIGATORIAS.filter((coluna) => !nomes.includes(coluna));
  if (faltando.length) {
    throw new BadRequestException(
      `Faltam colunas no cabeçalho: ${faltando.join(', ')}`,
    );
  }
  if (COLUNAS.some((c) => nomes.indexOf(c) !== nomes.lastIndexOf(c))) {
    throw new BadRequestException('Há colunas repetidas no cabeçalho.');
  }
  if (!registros.length) {
    throw new BadRequestException('O arquivo não tem nenhum contato.');
  }
  if (registros.length > MAX_LINHAS) {
    throw new BadRequestException(
      `O arquivo passa de ${MAX_LINHAS} linhas. Divida a importação.`,
    );
  }

  const validas: LinhaValida[] = [];
  const rejeitadas: LinhaRejeitada[] = [];
  const telefones = new Map<string, number>();

  for (const { record, info } of registros) {
    const valores = Object.fromEntries(
      COLUNAS.map((c) => [c, record[nomes.indexOf(c)] ?? '']),
    ) as Valores;
    const resultado = validar(info.lines, valores);

    if ('motivo' in resultado) {
      rejeitadas.push(resultado);
      continue;
    }
    const anterior = telefones.get(resultado.telefone);
    if (anterior) {
      rejeitadas.push({
        linha: info.lines,
        motivo: `Telefone repetido (já aparece na linha ${anterior})`,
        valores,
      });
      continue;
    }
    telefones.set(resultado.telefone, info.lines);
    validas.push(resultado);
  }

  const colunasIgnoradas = cabecalho.record.filter(
    (_, i) => !(COLUNAS as readonly string[]).includes(nomes[i]),
  );
  return { validas, rejeitadas, colunasIgnoradas };
}
