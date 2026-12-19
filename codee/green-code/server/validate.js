// Validação dos dados que chegam do navegador. Nunca confiamos no front-end.
export const LANGUAGES = ['javascript', 'python', 'html', 'css', 'outro'];
export const PROJECT_STATUSES = ['ideia', 'em_andamento', 'pausado', 'concluido'];

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

const fail = (msg) => {
  throw new ValidationError(msg);
};

export function isRealDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function parseLogInput(date, body) {
  if (!isRealDate(date)) fail('Data inválida. Use o formato AAAA-MM-DD.');
  // Aceita até ~1 dia à frente do relógio do servidor (diferença de fuso horário).
  const limit = Date.now() + 36 * 3600 * 1000;
  if (Date.parse(date + 'T00:00:00Z') > limit) fail('Não dá para registrar um dia que ainda não chegou.');

  const studied = body?.studied;
  if (typeof studied !== 'boolean') fail('Informe se você estudou (true/false).');
  const notes = String(body.notes ?? '').slice(0, 2000);

  if (!studied) return { date, studied: 0, language: null, minutes: 0, notes };

  if (!LANGUAGES.includes(body.language)) fail('Escolha a linguagem estudada.');
  const minutes = Number(body.minutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) fail('O tempo deve ser entre 1 e 1440 minutos.');
  return { date, studied: 1, language: body.language, minutes, notes };
}

export function parseGoalInput(body) {
  const out = {};
  if (body.progress !== undefined) {
    const p = Number(body.progress);
    if (!Number.isInteger(p) || p < 0 || p > 100) fail('O progresso deve ser um número inteiro de 0 a 100.');
    out.progress = p;
  }
  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name || name.length > 40) fail('O nome da meta deve ter de 1 a 40 caracteres.');
    out.name = name;
  }
  if (!Object.keys(out).length) fail('Nada para atualizar.');
  return out;
}

export function parseProjectInput(body, { partial = false } = {}) {
  const out = {};
  const has = (k) => body?.[k] !== undefined;

  if (!partial || has('name')) {
    const name = String(body?.name ?? '').trim();
    if (!name) fail('Dê um nome ao projeto.');
    if (name.length > 120) fail('O nome do projeto é muito longo (máximo 120).');
    out.name = name;
  }
  if (has('description')) {
    const d = String(body.description);
    if (d.length > 5000) fail('A descrição é muito longa (máximo 5000 caracteres).');
    out.description = d.trim();
  }
  if (has('language')) {
    const l = String(body.language).trim();
    if (l.length > 40) fail('Nome de linguagem muito longo.');
    out.language = l;
  }
  if (has('github_url')) {
    const u = String(body.github_url).trim();
    if (u) {
      let parsed;
      try {
        parsed = new URL(u);
      } catch {
        fail('O link do GitHub não é uma URL válida.');
      }
      if (!['http:', 'https:'].includes(parsed.protocol)) fail('O link deve começar com http:// ou https://');
      if (u.length > 300) fail('O link é muito longo.');
    }
    out.github_url = u;
  }
  if (has('code')) {
    const c = String(body.code);
    if (c.length > 120_000) fail('O código enviado é grande demais (máximo ~120 mil caracteres). Envie só os arquivos principais.');
    out.code = c;
  }
  if (has('status')) {
    if (!PROJECT_STATUSES.includes(body.status)) fail('Status inválido.');
    out.status = body.status;
  }
  return out;
}

export function parseMetaValue(body) {
  if (body === null || typeof body !== 'object' || !('value' in body)) fail('Envie { "value": ... }.');
  const json = JSON.stringify(body.value);
  if (json === undefined || json.length > 20_000) fail('Valor inválido ou grande demais.');
  return json;
}

export const META_KEYS = ['profile', 'chara'];
