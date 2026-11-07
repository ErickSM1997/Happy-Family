// Gateway da réplica local (faz o papel do Kong do Supabase) na porta 54321:
//   /auth/v1/* → Auth (9999)   /rest/v1/* → PostgREST (3000)
// Responde ao CORS, exige a chave (apikey) como o Supabase e repassa o resto sem mudar.
import { createServer, request } from 'node:http';

import { localKeys } from './keys.mjs';
import { ports } from './paths.mjs';

const { anonKey, serviceKey } = localKeys();
const VALID_KEYS = new Set([anonKey, serviceKey]);

const ROUTES = [
  { prefix: '/auth/v1', port: ports.auth, open: ['/verify', '/callback', '/authorize', '/health'] },
  { prefix: '/rest/v1', port: ports.rest, open: [] },
];

const CORS_HEADERS = {
  'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  'access-control-allow-headers':
    'authorization,x-client-info,apikey,content-type,prefer,accept,accept-profile,content-profile,range,x-supabase-api-version,x-upsert,cache-control',
  'access-control-expose-headers': 'content-range,content-location,x-supabase-api-version,range-unit',
  'access-control-max-age': '3600',
};

function corsFor(req) {
  return { ...CORS_HEADERS, 'access-control-allow-origin': req.headers.origin ?? '*', vary: 'Origin' };
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${ports.gateway}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsFor(req));
    return res.end();
  }
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', ...corsFor(req) });
    return res.end('{"ok":true}');
  }

  const route = ROUTES.find((r) => url.pathname === r.prefix || url.pathname.startsWith(`${r.prefix}/`));
  if (!route) {
    res.writeHead(404, { 'content-type': 'application/json', ...corsFor(req) });
    return res.end('{"message":"no Route matched with those values"}');
  }

  const upstreamPath = url.pathname.slice(route.prefix.length) || '/';
  const apikey = req.headers.apikey ?? url.searchParams.get('apikey');
  const isOpen = route.open.some((p) => upstreamPath === p || upstreamPath.startsWith(`${p}/`));
  if (!isOpen && !VALID_KEYS.has(String(apikey))) {
    res.writeHead(401, { 'content-type': 'application/json', ...corsFor(req) });
    return res.end('{"message":"Invalid API key"}');
  }

  const headers = { ...req.headers, host: `127.0.0.1:${route.port}` };
  delete headers['x-forwarded-host'];
  headers['x-forwarded-for'] = req.socket.remoteAddress ?? '127.0.0.1';
  headers['x-forwarded-proto'] = 'http';

  const upstream = request(
    { host: '127.0.0.1', port: route.port, method: req.method, path: upstreamPath + url.search, headers },
    (upRes) => {
      res.writeHead(upRes.statusCode ?? 502, { ...upRes.headers, ...corsFor(req) });
      upRes.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json', ...corsFor(req) });
    res.end('{"message":"upstream unavailable"}');
  });
  req.pipe(upstream);
});

server.listen(ports.gateway, '127.0.0.1');
