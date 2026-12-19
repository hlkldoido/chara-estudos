// Rotas assíncronas compatíveis com PostgreSQL/Supabase.
import { aiConfigured, config } from './config.js';
import { AiError, evaluateProject } from './ai.js';
import {
  META_KEYS, ValidationError, isRealDate, parseGoalInput, parseLogInput,
  parseMetaValue, parseProjectInput,
} from './validate.js';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const parseJson = (s) => {
  if (!s) return null;
  if (typeof s === 'object') return s;
  try { return JSON.parse(s); } catch { return null; }
};
const projectOut = (row) => ({ ...row, evaluation: parseJson(row.evaluation) });

export function createRoutes(db) {
  const one = async (sql, values = []) => (await db.query(sql, values)).rows[0] || null;
  const many = async (sql, values = []) => (await db.query(sql, values)).rows;
  const run = async (sql, values = []) => db.query(sql, values);
  const getProject = async (id) => {
    const row = await one('SELECT * FROM projects WHERE id = $1', [Number(id)]);
    if (!row) throw new HttpError(404, 'Projeto não encontrado.');
    return row;
  };
  const evaluating = new Set();
  const routes = [
    ['GET', '/api/health', async () => ({ ok: true, aiConfigured: aiConfigured(), model: aiConfigured() ? config.ai.model : null })],
    ['GET', '/api/state', async () => {
      const [goals, logs, projects, meta] = await Promise.all([
        many('SELECT id, key, name, icon, progress, position, updated_at FROM goals ORDER BY position, id'),
        many('SELECT date, studied, language, minutes, notes, updated_at FROM logs ORDER BY date'),
        many('SELECT * FROM projects ORDER BY created_at DESC, id DESC'),
        many('SELECT key, value FROM meta'),
      ]);
      return { goals, logs, projects: projects.map(projectOut),
        meta: Object.fromEntries(meta.map(m => [m.key, parseJson(m.value)])), aiConfigured: aiConfigured() };
    }],
    ['PUT', '/api/goals/:id', async ({ params, body }) => {
      const goal = await one('SELECT * FROM goals WHERE id = $1', [Number(params.id)]);
      if (!goal) throw new HttpError(404, 'Meta não encontrada.');
      const patch = parseGoalInput(body);
      const next = { ...goal, ...patch };
      const updated = await one(`UPDATE goals SET name=$1, progress=$2, updated_at=NOW()
        WHERE id=$3 RETURNING *`, [next.name, next.progress, goal.id]);
      return { goal: updated };
    }],
    ['PUT', '/api/logs/:date', async ({ params, body }) => {
      const log = parseLogInput(params.date, body);
      const saved = await one(`INSERT INTO logs (date, studied, language, minutes, notes, updated_at)
        VALUES ($1,$2,$3,$4,$5,NOW())
        ON CONFLICT(date) DO UPDATE SET studied=EXCLUDED.studied, language=EXCLUDED.language,
        minutes=EXCLUDED.minutes, notes=EXCLUDED.notes, updated_at=NOW()
        RETURNING date, studied, language, minutes, notes, updated_at`,
      [log.date, log.studied, log.language, log.minutes, log.notes]);
      return { log: saved };
    }],
    ['DELETE', '/api/logs/:date', async ({ params }) => {
      if (!isRealDate(params.date)) throw new ValidationError('Data inválida.');
      const result = await run('DELETE FROM logs WHERE date=$1', [params.date]);
      if (!result.rowCount) throw new HttpError(404, 'Não havia registro nesse dia.');
      return { ok: true };
    }],
    ['POST', '/api/projects', async ({ body }) => {
      const data = { name:'', description:'', language:'', github_url:'', code:'', status:'em_andamento', ...parseProjectInput(body) };
      const row = await one(`INSERT INTO projects (name,description,language,github_url,code,status)
        VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [data.name,data.description,data.language,data.github_url,data.code,data.status]);
      return { project: projectOut(row) };
    }],
    ['PUT', '/api/projects/:id', async ({ params, body }) => {
      const current = await getProject(params.id);
      const patch = parseProjectInput(body, { partial: true });
      if (!Object.keys(patch).length) throw new ValidationError('Nada para atualizar.');
      const next = { ...current, ...patch };
      const row = await one(`UPDATE projects SET name=$1, description=$2, language=$3, github_url=$4,
        code=$5, status=$6, updated_at=NOW() WHERE id=$7 RETURNING *`,
      [next.name,next.description,next.language,next.github_url,next.code,next.status,current.id]);
      return { project: projectOut(row) };
    }],
    ['DELETE', '/api/projects/:id', async ({ params }) => {
      await getProject(params.id);
      await run('DELETE FROM projects WHERE id=$1', [Number(params.id)]);
      return { ok: true };
    }],
    ['POST', '/api/projects/:id/evaluate', async ({ params }) => {
      const project = await getProject(params.id);
      if (evaluating.has(project.id)) throw new HttpError(409, 'Esse projeto já está sendo avaliado.');
      evaluating.add(project.id);
      try {
        const { evaluation, model } = await evaluateProject(project);
        const row = await one(`UPDATE projects SET evaluation=$1::jsonb, evaluated_at=NOW(),
          eval_model=$2, updated_at=NOW() WHERE id=$3 RETURNING *`,
        [JSON.stringify(evaluation), model, project.id]);
        return { project: projectOut(row) };
      } finally { evaluating.delete(project.id); }
    }],
    ['PUT', '/api/meta/:key', async ({ params, body }) => {
      if (!META_KEYS.includes(params.key)) throw new HttpError(404, 'Chave desconhecida.');
      await run(`INSERT INTO meta(key,value) VALUES($1,$2)
        ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value`, [params.key, parseMetaValue(body)]);
      return { ok: true };
    }],
  ];
  const compiled = routes.map(([method, pattern, handler]) => {
    const names = [];
    const re = new RegExp('^' + pattern.replace(/:([a-z]+)/g, (_, n) => (names.push(n), '([^/]+)')) + '$');
    return { method, re, names, handler };
  });
  return function match(method, pathname) {
    let pathMatched = false;
    for (const r of compiled) {
      const m = r.re.exec(pathname);
      if (!m) continue;
      pathMatched = true;
      if (r.method !== method) continue;
      const params = {};
      r.names.forEach((n, i) => { params[n] = decodeURIComponent(m[i + 1]); });
      return { handler: r.handler, params };
    }
    return { notFound: !pathMatched, methodNotAllowed: pathMatched };
  };
}
export { AiError };
