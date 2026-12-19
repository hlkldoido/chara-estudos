// Testes da API real (banco SQLite em memória) e da integração com a IA, usando um servidor de IA falso.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { openDb } from '../server/db.js';
import { createServer } from '../server/server.js';
import { config } from '../server/config.js';

const SECRET = 'sk-ant-test-SEGREDO-123';
let app, base, ai, aiBase, aiCalls, aiReply;

const listen = (srv) => new Promise((res) => srv.listen(0, '127.0.0.1', () => res(`http://127.0.0.1:${srv.address().port}`)));
const call = async (method, path, body, headers = {}) => {
  const r = await fetch(base + path, { method, headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers }, body: body !== undefined ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null), headers: r.headers };
};
const today = () => new Date().toISOString().slice(0, 10);

const GOOD_EVAL = {
  resumo: 'Projeto simples e funcional.', nota_geral: 7.5,
  criterios: Object.fromEntries(['organizacao', 'estrutura', 'boas_praticas', 'erros', 'eficiencia', 'criatividade'].map((k, i) => [k, { nota: 5 + i, comentario: 'ok ' + k }])),
  pontos_positivos: ['Código legível'], pontos_negativos: ['Sem testes'], erros_encontrados: [], sugestoes: ['Separe em módulos'], proximo_passo: 'Escreva testes.',
};

before(async () => {
  const db = openDb(':memory:');
  app = createServer(db);
  base = await listen(app);
  aiCalls = [];
  aiReply = () => ({ status: 200, json: { model: 'mock-model', content: [{ type: 'text', text: JSON.stringify(GOOD_EVAL) }] } });
  ai = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      aiCalls.push({ url: req.url, headers: req.headers, body: JSON.parse(raw || '{}') });
      const r = aiReply();
      res.writeHead(r.status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(r.json));
    });
  });
  aiBase = await listen(ai);
  config.ai.baseUrl = aiBase;
});
after(() => { app.close(); ai.close(); });

test('estado inicial: 4 metas em 0% e nada mais', async () => {
  const { status, body } = await call('GET', '/api/state');
  assert.equal(status, 200);
  assert.deepEqual(body.goals.map((g) => g.key), ['javascript', 'python', 'html', 'css']);
  assert.ok(body.goals.every((g) => g.progress === 0));
  assert.deepEqual(body.logs, []);
  assert.deepEqual(body.projects, []);
});

test('registros: criar, atualizar (upsert), "não estudei" zera linguagem/tempo e excluir', async () => {
  const d = today();
  let r = await call('PUT', `/api/logs/${d}`, { studied: true, language: 'python', minutes: 45, notes: 'loops' });
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.log.studied, r.body.log.language, r.body.log.minutes], [1, 'python', 45]);
  r = await call('PUT', `/api/logs/${d}`, { studied: true, language: 'css', minutes: 60, notes: '' });
  assert.equal(r.body.log.language, 'css');
  assert.equal((await call('GET', '/api/state')).body.logs.length, 1); // atualizou, não duplicou
  r = await call('PUT', `/api/logs/${d}`, { studied: false, language: 'python', minutes: 99, notes: 'cansaço' });
  assert.deepEqual([r.body.log.studied, r.body.log.language, r.body.log.minutes], [0, null, 0]);
  assert.equal((await call('DELETE', `/api/logs/${d}`)).status, 200);
  assert.equal((await call('DELETE', `/api/logs/${d}`)).status, 404);
});

test('registros: validação de data, tempo, linguagem e dia futuro', async () => {
  const bad = [
    ['2026-13-40', { studied: true, language: 'python', minutes: 30 }],
    ['2026-02-30', { studied: true, language: 'python', minutes: 30 }],
    ['ontem', { studied: true, language: 'python', minutes: 30 }],
    [today(), { studied: true, language: 'cobol', minutes: 30 }],
    [today(), { studied: true, language: 'python', minutes: 0 }],
    [today(), { studied: true, language: 'python', minutes: 1441 }],
    [today(), { studied: true, language: 'python', minutes: 2.5 }],
    [today(), { studied: 'sim', language: 'python', minutes: 30 }],
    ['2099-01-01', { studied: true, language: 'python', minutes: 30 }],
  ];
  for (const [date, body] of bad) {
    const r = await call('PUT', `/api/logs/${date}`, body);
    assert.equal(r.status, 400, `${date} ${JSON.stringify(body)}`);
    assert.ok(r.body.error);
  }
  assert.equal((await call('GET', '/api/state')).body.logs.length, 0);
});

test('metas: atualizar progresso e nome, rejeitar valores fora do intervalo', async () => {
  const { goals } = (await call('GET', '/api/state')).body;
  const py = goals.find((g) => g.key === 'python');
  assert.equal((await call('PUT', `/api/goals/${py.id}`, { progress: 35 })).body.goal.progress, 35);
  assert.equal((await call('PUT', `/api/goals/${py.id}`, { name: 'Python 3' })).body.goal.name, 'Python 3');
  for (const p of [-1, 101, 3.5, 'abc']) assert.equal((await call('PUT', `/api/goals/${py.id}`, { progress: p })).status, 400);
  assert.equal((await call('PUT', `/api/goals/${py.id}`, { name: '   ' })).status, 400);
  assert.equal((await call('PUT', '/api/goals/9999', { progress: 1 })).status, 404);
  const again = (await call('GET', '/api/state')).body.goals.find((g) => g.key === 'python');
  assert.deepEqual([again.progress, again.name], [35, 'Python 3']); // persistiu
});

test('projetos: criar, editar, validar link do GitHub, excluir', async () => {
  let r = await call('POST', '/api/projects', { name: 'Todo', language: 'JavaScript', github_url: 'https://github.com/a/b', description: 'x', code: 'let a=1', status: 'em_andamento' });
  assert.equal(r.status, 200);
  const id = r.body.project.id;
  r = await call('PUT', `/api/projects/${id}`, { status: 'concluido' });
  assert.equal(r.body.project.status, 'concluido');
  assert.equal(r.body.project.name, 'Todo'); // edição parcial preserva o resto
  assert.equal((await call('POST', '/api/projects', { name: '' })).status, 400);
  assert.equal((await call('POST', '/api/projects', { name: 'x', github_url: 'javascript:alert(1)' })).status, 400);
  assert.equal((await call('POST', '/api/projects', { name: 'x', github_url: 'não é url' })).status, 400);
  assert.equal((await call('POST', '/api/projects', { name: 'x', status: 'inventado' })).status, 400);
  assert.equal((await call('DELETE', `/api/projects/${id}`)).status, 200);
  assert.equal((await call('DELETE', `/api/projects/${id}`)).status, 404);
});

test('IA: sem chave configurada devolve erro claro (503) e não chama ninguém', async () => {
  config.ai.apiKey = '';
  const { body: { project } } = await call('POST', '/api/projects', { name: 'Sem chave', code: 'print(1)' });
  const n = aiCalls.length;
  const r = await call('POST', `/api/projects/${project.id}/evaluate`, {});
  assert.equal(r.status, 503);
  assert.equal(r.body.code, 'ai_not_configured');
  assert.match(r.body.error, /ANTHROPIC_API_KEY/);
  assert.equal(aiCalls.length, n);
});

test('IA: avaliação real passa pela API (chave só no servidor), é validada e salva no banco', async () => {
  config.ai.apiKey = SECRET;
  const { body: { project } } = await call('POST', '/api/projects', { name: 'Calculadora', language: 'Python', description: 'Soma números', code: 'def soma(a, b):\n    return a + b', github_url: 'https://github.com/x/y' });
  const r = await call('POST', `/api/projects/${project.id}/evaluate`, {});
  assert.equal(r.status, 200);
  const ev = r.body.project.evaluation;
  assert.equal(ev.nota_geral, 7.5);
  assert.equal(ev.criterios.organizacao.nota, 5);
  assert.deepEqual(ev.pontos_positivos, ['Código legível']);
  assert.equal(r.body.project.eval_model, 'mock-model');
  assert.ok(r.body.project.evaluated_at);

  // O que foi enviado à IA
  const sent = aiCalls.at(-1);
  assert.equal(sent.url, '/v1/messages');
  assert.equal(sent.headers['x-api-key'], SECRET);
  assert.ok(sent.headers['anthropic-version']);
  const text = sent.body.messages[0].content;
  assert.match(text, /Calculadora/);
  assert.match(text, /def soma/);
  assert.match(text, /Soma números/);
  assert.match(sent.body.system, /organizacao/);

  // A chave nunca aparece em nenhuma resposta do servidor
  const everything = JSON.stringify((await call('GET', '/api/state')).body) + JSON.stringify((await call('GET', '/api/health')).body) + JSON.stringify(r.body);
  assert.ok(!everything.includes(SECRET));
  // ...nem nos arquivos servidos ao navegador
  for (const f of ['/index.html', '/js/app.js', '/js/lib/api.js']) {
    const txt = await (await fetch(base + f)).text();
    assert.ok(!txt.includes(SECRET) && !/x-api-key/i.test(txt), f);
  }

  // Persistiu
  const again = (await call('GET', '/api/state')).body.projects.find((p) => p.id === project.id);
  assert.equal(again.evaluation.nota_geral, 7.5);
});

test('IA: aceita JSON dentro de cerca ```json e normaliza notas fora do intervalo', async () => {
  const messy = { ...GOOD_EVAL, nota_geral: 99, criterios: { ...GOOD_EVAL.criterios, erros: { nota: -4, comentario: 'x' }, eficiencia: { nota: null, comentario: 'sem dados' } } };
  aiReply = () => ({ status: 200, json: { content: [{ type: 'text', text: 'Aqui está:\n```json\n' + JSON.stringify(messy) + '\n```' }] } });
  const { body: { project } } = await call('POST', '/api/projects', { name: 'Cerca', description: 'só descrição' });
  const ev = (await call('POST', `/api/projects/${project.id}/evaluate`, {})).body.project.evaluation;
  assert.equal(ev.nota_geral, 10);
  assert.equal(ev.criterios.erros.nota, 0);
  assert.equal(ev.criterios.eficiencia.nota, null);
});

test('IA: erros da API viram mensagens úteis e não quebram o servidor', async () => {
  const { body: { project } } = await call('POST', '/api/projects', { name: 'Erros', code: 'x' });
  const run = async (reply) => { aiReply = () => reply; return call('POST', `/api/projects/${project.id}/evaluate`, {}); };

  let r = await run({ status: 401, json: { error: { message: 'invalid x-api-key' } } });
  assert.equal(r.body.code, 'ai_auth');
  assert.match(r.body.error, /chave/i);
  r = await run({ status: 429, json: { error: { message: 'rate' } } });
  assert.equal(r.status, 429);
  assert.equal(r.body.code, 'ai_rate_limit');
  r = await run({ status: 500, json: { error: { message: 'boom' } } });
  assert.equal(r.body.code, 'ai_http');
  r = await run({ status: 200, json: { content: [{ type: 'text', text: 'não sou JSON' }] } });
  assert.equal(r.body.code, 'bad_ai_output');
  assert.equal((await call('GET', '/api/health')).status, 200); // servidor segue de pé
});

test('memória da Chara e perfil: só chaves conhecidas, valores limitados', async () => {
  assert.equal((await call('PUT', '/api/meta/profile', { value: { name: 'Gabriel', gender: 'm' } })).status, 200);
  assert.equal((await call('PUT', '/api/meta/chara', { value: { recent: [1, 2], milestones: [3] } })).status, 200);
  const meta = (await call('GET', '/api/state')).body.meta;
  assert.equal(meta.profile.name, 'Gabriel');
  assert.deepEqual(meta.chara.milestones, [3]);
  assert.equal((await call('PUT', '/api/meta/qualquer', { value: 1 })).status, 404);
  assert.equal((await call('PUT', '/api/meta/profile', { value: 'x'.repeat(30000) })).status, 400);
  assert.equal((await call('PUT', '/api/meta/profile', {})).status, 400);
});

test('segurança: exige JSON, barra Host estranho, não vaza arquivos fora de public/', async () => {
  const r1 = await fetch(base + '/api/logs/2026-01-01', { method: 'PUT', headers: { 'content-type': 'text/plain' }, body: '{}' });
  assert.equal(r1.status, 415);
  const r2 = await new Promise((res) => http.get(base + '/api/health', { headers: { host: 'evil.example.com' } }, (r) => res(r.statusCode)));
  assert.equal(r2, 403);
  for (const path of ['/../server/config.js', '/..%2fserver%2fconfig.js', '/%2e%2e/package.json', '/.env']) {
    const r = await fetch(base + path);
    assert.ok([403, 404].includes(r.status), path + ' → ' + r.status);
  }
  assert.equal((await call('GET', '/api/nao-existe')).status, 404);
  assert.equal((await call('POST', '/api/state', {})).status, 405);
  const bad = await fetch(base + '/api/projects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{quebrado' });
  assert.equal(bad.status, 400);
  const big = await fetch(base + '/api/projects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'x', code: 'a'.repeat(500_000) }) }).catch(() => ({ status: 413 }));
  assert.ok([413, 400].includes(big.status));
  const page = await fetch(base + '/');
  assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
});
