// Traduções: pt-BR completo; es e en entram no app só quando tiverem todas as chaves.
import 'intl-pluralrules';

import { getLocales } from 'expo-localization';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';

import enAgenda from '@/locales/en/agenda.json';
import enCommon from '@/locales/en/common.json';
import enErrors from '@/locales/en/errors.json';
import enHome from '@/locales/en/home.json';
import enLists from '@/locales/en/lists.json';
import enNotifications from '@/locales/en/notifications.json';
import enOnboarding from '@/locales/en/onboarding.json';
import enProfile from '@/locales/en/profile.json';
import enTasks from '@/locales/en/tasks.json';
import esAgenda from '@/locales/es/agenda.json';
import esCommon from '@/locales/es/common.json';
import esErrors from '@/locales/es/errors.json';
import esHome from '@/locales/es/home.json';
import esLists from '@/locales/es/lists.json';
import esNotifications from '@/locales/es/notifications.json';
import esOnboarding from '@/locales/es/onboarding.json';
import esProfile from '@/locales/es/profile.json';
import esTasks from '@/locales/es/tasks.json';
import ptAgenda from '@/locales/pt-BR/agenda.json';
import ptCommon from '@/locales/pt-BR/common.json';
import ptErrors from '@/locales/pt-BR/errors.json';
import ptHome from '@/locales/pt-BR/home.json';
import ptLists from '@/locales/pt-BR/lists.json';
import ptNotifications from '@/locales/pt-BR/notifications.json';
import ptOnboarding from '@/locales/pt-BR/onboarding.json';
import ptProfile from '@/locales/pt-BR/profile.json';
import ptTasks from '@/locales/pt-BR/tasks.json';
import enQuestions from '@/locales/en/questions.json';
import enPolls from '@/locales/en/polls.json';
import enIdeas from '@/locales/en/ideas.json';
import enNotes from '@/locales/en/notes.json';
import enKnow from '@/locales/en/know.json';
import enStories from '@/locales/en/stories.json';
import enUs from '@/locales/en/us.json';
import esQuestions from '@/locales/es/questions.json';
import esPolls from '@/locales/es/polls.json';
import esIdeas from '@/locales/es/ideas.json';
import esNotes from '@/locales/es/notes.json';
import esKnow from '@/locales/es/know.json';
import esStories from '@/locales/es/stories.json';
import esUs from '@/locales/es/us.json';
import ptQuestions from '@/locales/pt-BR/questions.json';
import ptPolls from '@/locales/pt-BR/polls.json';
import ptIdeas from '@/locales/pt-BR/ideas.json';
import ptNotes from '@/locales/pt-BR/notes.json';
import ptKnow from '@/locales/pt-BR/know.json';
import ptStories from '@/locales/pt-BR/stories.json';
import ptUs from '@/locales/pt-BR/us.json';
import ptBalance from '@/locales/pt-BR/balance.json';
import esBalance from '@/locales/es/balance.json';
import enBalance from '@/locales/en/balance.json';

export const DEFAULT_LANGUAGE = 'pt-BR';
export const NAMESPACES = [
  'common',
  'onboarding',
  'home',
  'profile',
  'errors',
  'agenda',
  'tasks',
  'lists',
  'notifications',
  'questions',
  'polls',
  'ideas',
  'notes',
  'know',
  'stories',
  'us',
  'balance',
] as const;

type Tree = { [key: string]: string | Tree };

export const resources: Record<string, Record<(typeof NAMESPACES)[number], Tree>> = {
  'pt-BR': { common: ptCommon, onboarding: ptOnboarding, home: ptHome, profile: ptProfile, errors: ptErrors, agenda: ptAgenda, tasks: ptTasks, lists: ptLists, notifications: ptNotifications, questions: ptQuestions, polls: ptPolls, ideas: ptIdeas, notes: ptNotes, know: ptKnow, stories: ptStories, us: ptUs, balance: ptBalance },
  es: { common: esCommon, onboarding: esOnboarding, home: esHome, profile: esProfile, errors: esErrors, agenda: esAgenda, tasks: esTasks, lists: esLists, notifications: esNotifications, questions: esQuestions, polls: esPolls, ideas: esIdeas, notes: esNotes, know: esKnow, stories: esStories, us: esUs, balance: esBalance },
  en: { common: enCommon, onboarding: enOnboarding, home: enHome, profile: enProfile, errors: enErrors, agenda: enAgenda, tasks: enTasks, lists: enLists, notifications: enNotifications, questions: enQuestions, polls: enPolls, ideas: enIdeas, notes: enNotes, know: enKnow, stories: enStories, us: enUs, balance: enBalance },
};

function flatten(tree: Tree, prefix: string, out: Set<string>): Set<string> {
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.add(path);
    else flatten(value, path, out);
  }
  return out;
}

function keysOf(language: string): Set<string> {
  const out = new Set<string>();
  const namespaces = resources[language];
  if (!namespaces) return out;
  for (const ns of NAMESPACES) {
    for (const key of flatten(namespaces[ns], '', new Set())) out.add(`${ns}:${key}`);
  }
  return out;
}

/** Chaves do pt-BR que ainda faltam no idioma. */
export function missingKeys(language: string): string[] {
  const reference = keysOf(DEFAULT_LANGUAGE);
  const target = keysOf(language);
  return [...reference].filter((k) => !target.has(k));
}

/** Chaves que existem no idioma mas não no pt-BR (sobras de uma tradução antiga). */
export function extraKeys(language: string): string[] {
  const reference = keysOf(DEFAULT_LANGUAGE);
  return [...keysOf(language)].filter((k) => !reference.has(k));
}

/** Idiomas que podem ser escolhidos: o pt-BR e os que já têm todas as chaves. */
export function availableLanguages(): string[] {
  return Object.keys(resources).filter((l) => l === DEFAULT_LANGUAGE || missingKeys(l).length === 0);
}

/** Escolha manual (se disponível), senão o idioma do aparelho, senão pt-BR. Português de qualquer lugar vira pt-BR. */
export function resolveLanguage(preferred?: string | null, deviceTags?: string[]): string {
  const available = availableLanguages();
  const match = (tag: string | null | undefined): string | null => {
    if (!tag) return null;
    if (available.includes(tag)) return tag;
    const base = tag.split('-')[0]?.toLowerCase();
    if (base === 'pt') return DEFAULT_LANGUAGE;
    return available.find((l) => l.split('-')[0] === base) ?? null;
  };
  const tags = deviceTags ?? getLocales().map((l) => l.languageTag);
  return match(preferred) ?? tags.map(match).find(Boolean) ?? DEFAULT_LANGUAGE;
}

export async function initI18n(preferred?: string | null): Promise<void> {
  const language = resolveLanguage(preferred);
  if (i18next.isInitialized) {
    await i18next.changeLanguage(language);
    return;
  }
  await i18next.use(initReactI18next).init({
    resources,
    lng: language,
    fallbackLng: DEFAULT_LANGUAGE,
    ns: [...NAMESPACES],
    defaultNS: 'common',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

/** Troca o idioma do app (só para idiomas completos). */
export async function setLanguage(language: string): Promise<void> {
  if (!availableLanguages().includes(language)) return;
  await i18next.changeLanguage(language);
}

export { i18next };
