// Configuração do servidor. Lê o arquivo .env (se existir) e as variáveis de ambiente.
// A chave da API de IA vive SOMENTE aqui, no backend — nunca é enviada ao navegador.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    // Variáveis já definidas no ambiente têm prioridade sobre o arquivo.
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadDotEnv(path.join(ROOT, '.env'));

const env = process.env;

export const config = {
  port: Number(env.PORT) || 3000,
  host: env.HOST || '127.0.0.1',
  dbFile: path.resolve(ROOT, env.DB_FILE || 'data/greencode.db'),
  publicDir: path.join(ROOT, 'public'),
  ai: {
    apiKey: (env.ANTHROPIC_API_KEY || '').trim(),
    model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    // Só muda em testes (servidor falso) ou se você usar um proxy próprio.
    baseUrl: (env.ANTHROPIC_API_BASE || 'https://api.anthropic.com').replace(/\/$/, ''),
    timeoutMs: 90_000,
  },
};

export const aiConfigured = () => config.ai.apiKey.length > 0;
