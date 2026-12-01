import ptWords from '@/locales/pt-BR/effort.json';

/** Peso da tarefa: 1 = leve, 2 = média, 3 = pesada. */
export type Effort = 1 | 2 | 3;
export const EFFORTS: readonly Effort[] = [1, 2, 3];

export type EffortWords = { heavy: string[]; medium: string[]; light: string[] };

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Sugere o peso pelo título (palavras em locales/<idioma>/effort.json). Pesada vence média, que vence leve; padrão média. */
export function suggestEffort(title: string, words: EffortWords): Effort {
  const text = plain(title);
  const has = (list: string[]) => list.some((w) => text.includes(plain(w)));
  if (has(words.heavy)) return 3;
  if (has(words.medium)) return 2;
  if (has(words.light)) return 1;
  return 2;
}

const WORDS: Record<string, EffortWords> = { 'pt-BR': ptWords };

/** Palavras de peso do idioma (por enquanto só pt-BR; os outros usam as de pt-BR). */
export function effortWords(language: string): EffortWords {
  return WORDS[language] ?? ptWords;
}
