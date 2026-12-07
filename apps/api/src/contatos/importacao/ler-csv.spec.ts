import { gerarCsv } from '../../csv/csv.js';
import { lerCsv } from './ler-csv.js';

const ler = (texto: string) => lerCsv(Buffer.from(texto));

describe('lerCsv', () => {
  it.each([',', ';'])('aceita o delimitador "%s" e BOM', (d) => {
    const { validas } = ler(
      `﻿${['Nome', 'Telefone', 'Endereço', 'Tipo', 'Ativo'].join(d)}\r\n` +
        ['José', '(11) 99999-8888', 'Rua A', 'BOLSISTA', 'Não'].join(d),
    );
    expect(validas).toEqual([
      {
        linha: 2,
        nome: 'José',
        telefone: '+5511999998888',
        endereco: 'Rua A',
        tipo: 'bolsista',
        ativo: false,
      },
    ]);
  });

  it('célula vazia ou coluna ausente não vira valor', () => {
    const { validas } = ler('nome,telefone,tipo\nAna,11988887777,bolsista');
    expect(validas[0].endereco).toBeUndefined();
    expect(validas[0].ativo).toBeUndefined();
  });

  it('rejeita por linha, com o motivo e o número da linha no arquivo', () => {
    const { validas, rejeitadas } = ler(
      [
        'nome,telefone,tipo,ativo',
        ',123,aluno,talvez',
        '',
        'Ana,11988887777,bolsista,',
        ',,,',
        'Bia,(11) 98888-7777,bolsista,',
      ].join('\n'),
    );
    expect(validas.map((l) => l.linha)).toEqual([4]);
    expect(rejeitadas.map((l) => l.linha)).toEqual([2, 6]);
    expect(rejeitadas[0].motivo).toMatch(/Nome.*Telefone.*Tipo.*Ativo/);
    expect(rejeitadas[1].motivo).toContain('linha 4');
  });

  it('neutraliza fórmulas já na importação', () => {
    const { validas } = ler(
      'nome,telefone,endereco,tipo\n=1+1,11988887777,@x,bolsista',
    );
    expect(validas[0]).toMatchObject({ nome: "'=1+1", endereco: "'@x" });
  });

  it('informa colunas ignoradas', () => {
    expect(
      ler('nome,telefone,tipo,email\nAna,11988887777,bolsista,a@b.com')
        .colunasIgnoradas,
    ).toEqual(['email']);
  });

  it.each([
    ['', /vazio/],
    ['nome,telefone\nAna,1', /Faltam colunas.*tipo/],
    ['nome,telefone,tipo', /nenhum contato/],
    ['nome,nome,telefone,tipo\na,b,c,d', /repetidas/],
    ['nome,telefone,tipo\n"Ana,1,bolsista', /mal formado/],
  ])('recusa o arquivo %j', (texto, erro) => {
    expect(() => ler(texto)).toThrow(erro);
  });

  it('recusa arquivo que não é UTF-8', () => {
    const latin1 = Buffer.from('nome,telefone,tipo\nJosé,1,x', 'latin1');
    expect(() => lerCsv(latin1)).toThrow(/UTF-8/);
  });

  it('lê de volta o que a exportação gera', () => {
    const csv = gerarCsv(
      ['nome', 'telefone', 'endereco', 'tipo', 'ativo'],
      [['Ana; "A"', '+5511988887777', 'Rua 1', 'bolsista', 'sim']],
    );
    expect(csv).toContain(";'+5511988887777;");
    expect(ler(csv).validas[0]).toMatchObject({
      nome: 'Ana; "A"',
      telefone: '+5511988887777',
      ativo: true,
    });
  });
});
