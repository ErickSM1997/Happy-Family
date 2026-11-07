/** Os 31 caracteres do código de convite (sem 0/O, 1/I/L, que se confundem). Igual ao servidor. */
export const INVITE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const INVITE_CODE_LENGTH = 6;

const CODE_CHAR = '[2-9A-HJKMNP-Z]';
const LINK = /\/c\/([A-Za-z0-9]{6})(?![A-Za-z0-9])/;
const IN_MESSAGE = new RegExp(`(?:^|[^A-Z0-9])(${CODE_CHAR}{3})[\\s-]?(${CODE_CHAR}{3})(?![A-Z0-9])`);

/**
 * Deixa o código como o servidor espera, do jeito que a pessoa digitou ou colou:
 * minúsculas, espaços, hífen, o link inteiro ou a mensagem de convite inteira.
 */
export function normalizeInviteCode(input: string): string {
  const text = input ?? '';
  const fromLink = text.match(LINK)?.[1];
  if (fromLink) return fromLink.toUpperCase();
  const compact = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (compact.length <= INVITE_CODE_LENGTH) return compact;
  const inMessage = text.toUpperCase().match(IN_MESSAGE);
  if (inMessage?.[1] && inMessage[2]) return inMessage[1] + inMessage[2];
  return compact.slice(0, INVITE_CODE_LENGTH);
}

export function isCompleteInviteCode(code: string): boolean {
  return new RegExp(`^${CODE_CHAR}{6}$`).test(code);
}

/** "ABC234" → "ABC 234" (mais fácil de ler e ditar). */
export function formatInviteCode(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`.trim();
}

export function inviteLink(code: string, baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/c/${code}`;
}
