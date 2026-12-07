import { stringify } from 'csv-stringify/sync';

/**
 * Proteção contra CSV injection: planilhas executam células que começam com
 * estes caracteres como fórmula.
 */
export function protegerFormula(valor: string) {
  return /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
}

/** CSV para abrir no Excel brasileiro: `;`, UTF-8 com BOM e sem fórmulas. */
export function gerarCsv(colunas: string[], linhas: string[][]) {
  return stringify(
    [colunas, ...linhas.map((linha) => linha.map(protegerFormula))],
    { delimiter: ';', bom: true, record_delimiter: 'windows' },
  );
}
