export type BirthdayParts = { day: string; month: string; year: string };

const pad = (n: number) => String(n).padStart(2, '0');

/** Junta dia/mês/ano digitados. Tudo vazio = sem aniversário (é opcional). */
export function composeBirthday(parts: BirthdayParts, today: string): { value: string | null; valid: boolean } {
  const day = parts.day.trim();
  const month = parts.month.trim();
  const year = parts.year.trim();
  if (!day && !month && !year) return { value: null, valid: true };
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y) || year.length !== 4) {
    return { value: null, valid: false };
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  const exists = date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  const value = `${y}-${pad(m)}-${pad(d)}`;
  if (!exists || y < 1900 || value > today) return { value: null, valid: false };
  return { value, valid: true };
}

export function splitBirthday(value: string | null): BirthdayParts {
  if (!value) return { day: '', month: '', year: '' };
  const [year = '', month = '', day = ''] = value.split('-');
  return { day, month, year };
}
