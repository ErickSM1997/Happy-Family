// Serve a pasta web/ localmente, com a mesma regra de /c/* do _redirects.
// Uso: npm run web:serve  →  http://localhost:8090/c/ABC234
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const port = Number(process.env.PORT ?? 8090);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
};

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${port}`);
  let path = decodeURIComponent(url.pathname);
  if (/^\/c\/[^/]+\/?$/.test(path)) path = '/c/index.html';
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(root, path));
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('não encontrado');
    return;
  }
  const type = path.startsWith('/.well-known/') ? 'application/json' : (TYPES[extname(file)] ?? 'application/octet-stream');
  res.writeHead(200, { 'content-type': type });
  res.end(readFileSync(file));
}).listen(port, () => console.log(`› web/ em http://localhost:${port}`));
