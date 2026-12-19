// Rotas da API. Cada rota recebe (ctx) e devolve um objeto JSON (ou lança um erro com .status).
import { aiConfigured, config } from './config.js';
import { AiError, evaluateProject } from './ai.js';
import {
  META_KEYS,
  ValidationError,
  isRealDate,
  parseGoalInput,
  parseLogInput,
  parseMetaValue,
  parseProjectInput,
} from './validate.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const parseJson = (s) => {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};

const projectOut = (row) => ({
  ...row,
  evaluation: row.evaluation ? parseJson(row.evaluation) : null,
});

export function createRoutes(db) {
  const q = {
    goals: db.prepare('SELECT id, key, name, icon, progress, position, updated_at FROM goals ORDER BY position, id'),
    goal: db.prepare('SELECT * FROM goals WHERE id = ?'),
    logs: db.prepare('SELECT date, studied, language, minutes, notes, updated_at FROM logs ORDER BY date'),
    upsertLog: db.prepare(`
      INSERT INTO logs (date, studied, language, minutes, notes, updated_at)
      VALUES (:date, :studied, :language, :minutes, :notes, datetime('now'))
      ON CONFLICT(date) DO UPDATE SET studied = excluded.studied, language = excluded.language,
        minutes = excluded.minutes, notes = excluded.notes, updated_at = datetime('now')`),
    getLog: db.prepare('SELECT date, studied, language, minutes, notes, updated_at FROM logs WHERE date = ?'),
    delLog: db.prepare('DELETE FROM logs WHERE date = ?'),
    projects: db.prepare('SELECT * FROM projects ORDER BY created_at DESC, id DESC'),
    project: db.prepare('SELECT * FROM projects WHERE id = ?'),
    insProject: db.prepare(`INSERT INTO projects (name, description, language, github_url, code, status)
      VALUES (:name, :description, :language, :github_url, :code, :status)`),
    delProject: db.prepare('DELETE FROM projects WHERE id = ?'),
    meta: db.prepare('SELECT key, value FROM meta'),
    getMeta: db.prepare('SELECT value FROM meta WHERE key = ?'),
    setMeta: db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'),
  };

  const getProject = (id) => {
    const row = q.project.get(Number(id));
    if (!row) throw new HttpError(404, 'Projeto não encontrado.');
    return row;
  };

  // Evita disparar duas avaliações (e dois gastos de API) para o mesmo projeto ao mesmo tempo.
  const evaluating = new Set();

  const routes = [
    ['GET', '/api/health', () => ({ ok: true, aiConfigured: aiConfigured(), model: aiConfigured() ? config.ai.model : null })],

    // Tudo que o painel precisa para desenhar a tela, numa chamada só.
    ['GET', '/api/state', () => ({
      goals: q.goals.all(),
      logs: q.logs.all(),
      projects: q.projects.all().map(projectOut),
      meta: Object.fromEntries(q.meta.all().map((m) => [m.key, parseJson(m.value)])),
      aiConfigured: aiConfigured(),
    })],

    ['PUT', '/api/goals/:id', ({ params, body }) => {
      const goal = q.goal.get(Number(params.id));
      if (!goal) throw new HttpError(404, 'Meta não encontrada.');
      const patch = parseGoalInput(body);
      const next = { ...goal, ...patch };
      db.prepare("UPDATE goals SET name = ?, progress = ?, updated_at = datetime('now') WHERE id = ?").run(next.name, next.progress, goal.id);
      return { goal: q.goal.get(goal.id) };
    }],

    ['PUT', '/api/logs/:date', ({ params, body }) => {
      const log = parseLogInput(params.date, body);
      q.upsertLog.run(log);
      return { log: q.getLog.get(log.date) };
    }],

    ['DELETE', '/api/logs/:date', ({ params }) => {
      if (!isRealDate(params.date)) throw new ValidationError('Data inválida.');
      const info = q.delLog.run(params.date);
      if (!info.changes) throw new HttpError(404, 'Não havia registro nesse dia.');
      return { ok: true };
    }],

    ['POST', '/api/projects', ({ body }) => {
      const data = { name: '', description: '', language: '', github_url: '', code: '', status: 'em_andamento', ...parseProjectInput(body) };
      const info = q.insProject.run(data);
      return { project: projectOut(q.project.get(Number(info.lastInsertRowid))) };
    }],

    ['PUT', '/api/projects/:id', ({ params, body }) => {
      const current = getProject(params.id);
      const patch = parseProjectInput(body, { partial: true });
      if (!Object.keys(patch).length) throw new ValidationError('Nada para atualizar.');
      const next = { ...current, ...patch };
      db.prepare(`UPDATE projects SET name = ?, description = ?, language = ?, github_url = ?, code = ?, status = ?,
        updated_at = datetime('now') WHERE id = ?`)
        .run(next.name, next.description, next.language, next.github_url, next.code, next.status, current.id);
      return { project: projectOut(q.project.get(current.id)) };
    }],

    ['DELETE', '/api/projects/:id', ({ params }) => {
      getProject(params.id);
      q.delProject.run(Number(params.id));
      return { ok: true };
    }],

    ['POST', '/api/projects/:id/evaluate', async ({ params }) => {
      const project = getProject(params.id);
      if (evaluating.has(project.id)) throw new HttpError(409, 'Esse projeto já está sendo avaliado.');
      evaluating.add(project.id);
      try {
        const { evaluation, model } = await evaluateProject(project);
        db.prepare("UPDATE projects SET evaluation = ?, evaluated_at = datetime('now'), eval_model = ? WHERE id = ?")
          .run(JSON.stringify(evaluation), model, project.id);
        return { project: projectOut(q.project.get(project.id)) };
      } finally {
        evaluating.delete(project.id);
      }
    }],

    ['PUT', '/api/meta/:key', ({ params, body }) => {
      if (!META_KEYS.includes(params.key)) throw new HttpError(404, 'Chave desconhecida.');
      q.setMeta.run(params.key, parseMetaValue(body));
      return { ok: true };
    }],
  ];

  // Transforma "/api/logs/:date" numa expressão regular.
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
      r.names.forEach((n, i) => (params[n] = decodeURIComponent(m[i + 1])));
      return { handler: r.handler, params };
    }
    return { notFound: !pathMatched, methodNotAllowed: pathMatched };
  };
}

export { AiError };
