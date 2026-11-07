/** Só os dígitos de um texto (colado, com espaços, hífens etc.), até `max` caracteres. */
export function onlyDigits(text: string, max = Number.POSITIVE_INFINITY): string {
  return text.replace(/\D/g, '').slice(0, max);
}
