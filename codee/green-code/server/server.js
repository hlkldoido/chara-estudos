// Servidor HTTP: frontend estático + API com PostgreSQL/Supabase.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, aiConfigured } from './config.js';
import { openDb } from './db.js';
import { AiError } from './ai.js';
import { ValidationError } from './validate.js';
import { HttpError, createRoutes } from './routes.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const MAX_BODY = 400_000; // bytes

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'content-security-policy': [
    "default-src 'self'",
    "style-src 'self' https://fonts.googleapis.com 'unsafe-inline'",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    "script-src 'self'",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; '),
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...SECURITY_HEADERS,
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new HttpError(413, 'Conteúdo grande demais.'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'JSON inválido.'));
      }
    });
    req.on('error', reject);
  });
}

// Defesa simples: o servidor é local e sem login, então só aceitamos pedidos
// cujo "Host" seja o próprio endereço local (barra "DNS rebinding").
function hostAllowed(req) {
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  if (!['127.0.0.1', '::1', 'localhost'].includes(config.host)) return true; // exposto de propósito (HOST=0.0.0.0)
  return ['localhost', '127.0.0.1', '[::1]'].includes(host);
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(config.publicDir, rel));
  if (!file.startsWith(config.publicDir + path.sep)) return sendJson(res, 403, { error: 'Acesso negado.' });
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return sendJson(res, 404, { error: 'Não encontrado.' });
    res.writeHead(200, {
      'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-cache',
      ...SECURITY_HEADERS,
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

export function createServer(db) {
  const match = createRoutes(db);

  return http.createServer(async (req, res) => {
    try {
      if (!hostAllowed(req)) return sendJson(res, 403, { error: 'Host não permitido.' });
      const url = new URL(req.url, 'http://localhost');
      const { pathname } = url;

      if (!pathname.startsWith('/api/')) {
        if (!['GET', 'HEAD'].includes(req.method)) return sendJson(res, 405, { error: 'Método não permitido.' });
        return serveStatic(req, res, pathname);
      }

      const found = match(req.method, pathname);
      if (found.notFound) return sendJson(res, 404, { error: 'Rota não encontrada.' });
      if (found.methodNotAllowed) return sendJson(res, 405, { error: 'Método não permitido.' });

      let body = {};
      if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
        // Exigir JSON impede que outros sites enviem formulários para o seu servidor local.
        if (!String(req.headers['content-type'] || '').startsWith('application/json')) {
          throw new HttpError(415, 'Use Content-Type: application/json.');
        }
        body = await readBody(req);
      }
      sendJson(res, 200, await found.handler({ params: found.params, body, query: url.searchParams }));
    } catch (err) {
      if (err instanceof AiError) return sendJson(res, err.status, { error: err.message, code: err.code });
      if (err instanceof ValidationError || err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
      console.error('Erro inesperado:', err);
      sendJson(res, 500, { error: 'Erro interno no servidor.' });
    }
  });
}

// Só inicia automaticamente quando executado diretamente (npm start).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const start = async () => {
    const db = await openDb(config.databaseUrl);
    const server = createServer(db);
    server.listen(config.port, config.host, () => {
      console.log('\\n  ▶ GREEN CODE disponível na porta ' + config.port);
      console.log('    Banco de dados: Supabase PostgreSQL');
      console.log('    IA (avaliar projetos): ' + (aiConfigured() ? 'configurada (' + config.ai.model + ')' : 'não configurada'));
    });
    const shutdown = async () => {
      server.close();
      await db.end();
      process.exit(0);
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  };
  start().catch((err) => {
    console.error('Falha ao iniciar GREEN CODE:', err.message);
    process.exit(1);
  });
}
