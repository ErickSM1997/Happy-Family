// Montagem e envio dos avisos (Expo Push). Sem nada específico do Deno: os testes do Jest usam este
// arquivo direto, e a Edge Function só liga as dependências (banco e rede).

export type PushRow = {
  id: number;
  user_id: string;
  type: string;
  data: Record<string, unknown>;
  url: string;
  locale: string | null;
  tokens: string[];
};

export type ExpoMessage = {
  to: string;
  title: string;
  body: string;
  data: { url: string };
  sound: 'default';
  channelId: 'default';
};

export type ExpoTicket = { status: 'ok'; id: string } | { status: 'error'; message: string; details?: { error?: string } };

export type DispatchDeps = {
  claim: () => Promise<PushRow[]>;
  send: (messages: ExpoMessage[]) => Promise<ExpoTicket[]>;
  finish: (sent: number[], failed: number[], error: string | null) => Promise<void>;
  dropTokens: (tokens: string[]) => Promise<void>;
};

type Messages = Record<string, Record<string, unknown>>;

const DEFAULT_LOCALE = 'pt-BR';
const CHUNK = 100;

/** Texto pelo caminho "a.b" no idioma da pessoa; se faltar, em pt-BR. */
function lookup(messages: Messages, locale: string, path: string): string {
  const find = (lang: string) =>
    path.split('.').reduce<unknown>((node, key) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[key] : undefined), messages[lang]);
  const found = find(locale) ?? find(DEFAULT_LOCALE);
  return typeof found === 'string' ? found : '';
}

function fill(template: string, vars: Record<string, unknown>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => (vars[key] === undefined || vars[key] === null ? '' : String(vars[key])));
}

export function renderPush(row: PushRow, messages: Messages): { title: string; body: string } {
  const locale = row.locale && messages[row.locale] ? row.locale : DEFAULT_LOCALE;
  const t = (path: string, vars: Record<string, unknown> = {}) => fill(lookup(messages, locale, path), vars);
  const d = row.data;
  const actor = typeof d.actor === 'string' && d.actor ? d.actor : t('partnerFallback');
  const title = typeof d.title === 'string' ? d.title : '';

  switch (row.type) {
    case 'task_assigned':
    case 'task_completed':
      return { title: t(`${row.type}.title`, { actor }), body: t(`${row.type}.body`, { title }) };
    case 'task_nudge': {
      const level = Math.min(3, Math.max(1, Number(d.level) || 1));
      return { title: t('task_nudge.title', { actor }), body: t(`task_nudge.level${level}`, { title }) };
    }
    case 'event_reminder': {
      const key = d.all_day ? `allDay_${String(d.offset)}` : String(d.offset);
      return { title, body: t(`event_reminder.${key}`, { time: d.time }) };
    }
    case 'important_date':
      if (d.derived) return { title: t('important_date.birthdayOf', { name: d.name ?? '' }), body: t('important_date.birthdayBody') };
      return { title, body: t(`important_date.${String(d.offset)}`) };
    case 'milestone': {
      const count = Number(d.value) || 0;
      const key = d.kind === 'years' ? (count === 1 ? 'milestone.years_one' : 'milestone.years_other') : 'milestone.days';
      return { title: t(key, { count }), body: t('milestone.body') };
    }
    case 'daily_question':
      return { title: t('daily_question.title'), body: text(d.question) };
    case 'question_answered':
      return {
        title: t('question_answered.title', { actor }),
        body: t(d.revealed ? 'question_answered.revealed' : 'question_answered.waiting'),
      };
    case 'poll_created':
      return { title: t('poll_created.title', { actor }), body: text(d.question) };
    case 'poll_closed':
      return { title: t('poll_closed.title'), body: t('poll_closed.body', { question: text(d.question) }) };
    case 'idea_match':
      return { title: t('idea_match.title'), body: t('idea_match.body', { title }) };
    case 'plan_scheduled': {
      const date = typeof d.date === 'string' ? longDate(d.date, locale) : '';
      const key = d.time ? 'plan_scheduled.withTime' : 'plan_scheduled.allDay';
      return { title: t('plan_scheduled.title', { actor }), body: t(key, { title, date, time: d.time }) };
    }
    case 'note_new':
      return { title: t('note_new.title', { actor }), body: text(d.preview) };
    default:
      return { title: '', body: '' };
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** "sábado, 12 de dezembro" no idioma de quem recebe (a data já vem no fuso dessa pessoa). */
function longDate(date: string, locale: string): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(parsed);
}

/** Uma mensagem por aparelho de cada pessoa (com o link profundo). */
export function toExpoMessages(rows: PushRow[], messages: Messages): { messages: ExpoMessage[]; owners: { rowId: number; token: string }[] } {
  const out: ExpoMessage[] = [];
  const owners: { rowId: number; token: string }[] = [];
  for (const row of rows) {
    const { title, body } = renderPush(row, messages);
    for (const token of row.tokens) {
      out.push({ to: token, title, body, data: { url: row.url }, sound: 'default', channelId: 'default' });
      owners.push({ rowId: row.id, token });
    }
  }
  return { messages: out, owners };
}

/**
 * Pega a fila, envia e marca. Um aviso conta como enviado se chegou a algum aparelho (ou se a pessoa
 * não tem aparelho registrado); se só deu erro, volta para a fila e tenta de novo depois.
 * Tokens de aparelhos que não existem mais são apagados.
 */
export async function dispatch(deps: DispatchDeps, messages: Messages): Promise<{ sent: number; failed: number; dropped: number }> {
  const rows = await deps.claim();
  if (rows.length === 0) return { sent: 0, failed: 0, dropped: 0 };

  const { messages: all, owners } = toExpoMessages(rows, messages);
  const ok = new Map<number, number>();
  const errors = new Map<number, number>();
  const dead: string[] = [];
  let lastError: string | null = null;

  for (let i = 0; i < all.length; i += CHUNK) {
    const chunk = all.slice(i, i + CHUNK);
    let tickets: ExpoTicket[];
    try {
      tickets = await deps.send(chunk);
    } catch (error) {
      lastError = String(error);
      chunk.forEach((_, j) => {
        const owner = owners[i + j];
        if (owner) errors.set(owner.rowId, (errors.get(owner.rowId) ?? 0) + 1);
      });
      continue;
    }
    chunk.forEach((_, j) => {
      const owner = owners[i + j];
      const ticket = tickets[j];
      if (!owner) return;
      if (ticket?.status === 'ok') ok.set(owner.rowId, (ok.get(owner.rowId) ?? 0) + 1);
      else if (ticket?.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') dead.push(owner.token);
      else {
        lastError = ticket?.status === 'error' ? ticket.message : 'sem resposta';
        errors.set(owner.rowId, (errors.get(owner.rowId) ?? 0) + 1);
      }
    });
  }

  const sent = rows.filter((r) => (ok.get(r.id) ?? 0) > 0 || (errors.get(r.id) ?? 0) === 0).map((r) => r.id);
  const failed = rows.filter((r) => !sent.includes(r.id)).map((r) => r.id);
  if (dead.length > 0) await deps.dropTokens(dead);
  await deps.finish(sent, failed, failed.length > 0 ? lastError : null);
  return { sent: sent.length, failed: failed.length, dropped: dead.length };
}
