import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

/** Converte para E.164, assumindo Brasil se faltar o DDI. */
export function normalizarTelefone(valor: string): string | null {
  const numero = parsePhoneNumberFromString(valor, {
    defaultCountry: 'BR',
    extract: false,
  });
  return numero?.isValid() ? numero.number : null;
}
