import { normalizarTelefone } from './telefone.js';

describe('normalizarTelefone', () => {
  it.each([
    ['(11) 99999-8888', '+5511999998888'],
    ['11999998888', '+5511999998888'],
    ['+55 11 99999-8888', '+5511999998888'],
    ['+351 912 345 678', '+351912345678'],
  ])('%s -> %s', (entrada, esperado) => {
    expect(normalizarTelefone(entrada)).toBe(esperado);
  });

  it.each(['', '123', 'abc', '99999-8888', 'ligar 11999998888'])(
    'rejeita "%s"',
    (entrada) => {
      expect(normalizarTelefone(entrada)).toBeNull();
    },
  );
});
