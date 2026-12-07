import { usaApenasVariaveisConhecidas } from './templates.schema.js';

describe('variáveis dos templates', () => {
  it.each(['Olá!', 'Oi {nome}, {periodo} em {data}. {nome}'])(
    'aceita "%s"',
    (texto) => expect(usaApenasVariaveisConhecidas(texto)).toBe(true),
  );

  it.each(['{Nome}', '{telefone}', '{{nome}}', 'Oi {nome', 'fim}', '{}'])(
    'rejeita "%s"',
    (texto) => expect(usaApenasVariaveisConhecidas(texto)).toBe(false),
  );
});
