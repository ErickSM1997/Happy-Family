// Caixa de e-mail falsa da réplica local.
// SMTP na porta 2500 (recebe os e-mails do Auth) e HTTP na 54324:
//   GET    /messages?to=<email>  → [{ to, subject, text, html, receivedAt }]
//   DELETE /messages             → limpa a caixa
//   GET    /templates/<nome>     → modelos de e-mail do Auth (supabase/templates)
//   GET    /health
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { basename, join } from 'node:path';

import { simpleParser } from 'mailparser';
import { SMTPServer } from 'smtp-server';

import { paths, ports } from './paths.mjs';

/** @type {{ to: string; subject: string; text: string; html: string; receivedAt: string }[]} */
let messages = [];
if (existsSync(paths.mailStore)) {
  messages = readFileSync(paths.mailStore, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

const htmlToText = (html) =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const smtp = new SMTPServer({
  authOptional: true,
  allowInsecureAuth: true,
  disabledCommands: ['STARTTLS'],
  onAuth(auth, _session, callback) {
    callback(null, { user: auth.username });
  },
  onData(stream, session, callback) {
    simpleParser(stream)
      .then((mail) => {
        const html = typeof mail.html === 'string' ? mail.html : '';
        const text = mail.text ?? htmlToText(html);
        const recipients = session.envelope.rcptTo.map((r) => r.address.toLowerCase());
        for (const to of recipients) {
          const message = { to, subject: mail.subject ?? '', text, html, receivedAt: new Date().toISOString() };
          messages.push(message);
          appendFileSync(paths.mailStore, `${JSON.stringify(message)}\n`);
        }
        callback();
      })
      .catch(callback);
  },
});
smtp.listen(ports.smtp, '127.0.0.1');

const http = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${ports.mailHttp}`);
  const send = (status, body, type = 'application/json') => {
    res.writeHead(status, { 'content-type': type, 'access-control-allow-origin': '*' });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };

  if (url.pathname === '/health') return send(200, { ok: true });

  if (url.pathname === '/messages' && req.method === 'GET') {
    const to = url.searchParams.get('to')?.toLowerCase();
    return send(200, to ? messages.filter((m) => m.to === to) : messages);
  }

  if (url.pathname === '/messages' && req.method === 'DELETE') {
    messages = [];
    writeFileSync(paths.mailStore, '');
    return send(204, '');
  }

  if (url.pathname.startsWith('/templates/')) {
    const file = join(paths.templates, basename(url.pathname));
    if (!existsSync(file)) return send(404, { error: 'not_found' });
    return send(200, readFileSync(file, 'utf8'), 'text/html; charset=utf-8');
  }

  return send(404, { error: 'not_found' });
});
http.listen(ports.mailHttp, '127.0.0.1');
