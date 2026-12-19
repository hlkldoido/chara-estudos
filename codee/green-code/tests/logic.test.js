// Testes da lógica pura: datas, estatísticas e falas da Chara. Rode com:  npm test
process.env.TZ = 'America/Sao_Paulo'; // os testes de data valem no fuso do Brasil (com histórico de horário de verão)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../public/js/lib/dates.js';
import * as S from '../public/js/lib/stats.js';
import * as C from '../public/js/lib/chara.js';

const L = (date, minutes = 30, language = 'python') => ({ date, studied: 1, language, minutes, notes: '' });
const X = (date) => ({ date, studied: 0, language: null, minutes: 0, notes: '' });
const baseCtx = (over = {}) => {
  const logs = over.logs || [];
  const today = over.today || '2026-12-18';
  const map = S.logMap(logs);
  return {
    name: 'Gabriel', gender: 'm', today, hour: 15, logs, goals: [{ key: 'python', name: 'Python', progress: 20 }],
    projects: [], stats: S.computeStats({ logs, projects: [], today }), missed: S.missedRun(map, logs, today),
    studiedToday: S.studiedOn(map, today), ...over,
  };
};

test('datas: semana começa na segunda e vai até domingo', () => {
  assert.equal(D.weekStart('2026-12-18'), '2026-12-14'); // sexta → segunda
  assert.equal(D.weekStart('2026-12-20'), '2026-12-14'); // domingo ainda é da mesma semana
  assert.equal(D.weekStart('2026-12-21'), '2026-12-21'); // segunda
  assert.deepEqual(D.weekDays('2026-12-18').map(D.dayNumber), [14, 15, 16, 17, 18, 19, 20]);
  assert.equal(D.weekdayIndex('2026-12-14'), 0);
  assert.equal(D.weekdayIndex('2026-12-20'), 6);
});

test('datas: somar dias atravessa mês, ano e fevereiro bissexto', () => {
  assert.equal(D.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(D.addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(D.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(D.addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(D.diffDays('2026-12-18', '2026-12-01'), 17);
  assert.equal(D.diffDays('2026-11-01', '2026-10-31'), 1);
});

test('datas: diferença de dias não quebra no horário de verão (virada de outubro/março)', () => {
  for (const [a, b] of [['2026-03-30', '2026-03-01'], ['2026-11-05', '2026-10-25'], ['2018-11-05', '2018-11-03']]) {
    const n = D.diffDays(a, b);
    assert.equal(D.addDays(b, n), a);
  }
});

test('datas: grade do mês', () => {
  const weeks = D.monthGrid(2026, 12); // 1º/12/2026 é terça
  assert.equal(weeks[0][0], null);
  assert.equal(weeks[0][1], '2026-12-01');
  assert.equal(weeks.flat().filter(Boolean).length, 31);
  assert.ok(weeks.every((w) => w.length === 7));
  assert.equal(D.daysInMonth(2028, 2), 29);
  assert.deepEqual(D.shiftMonth({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
  assert.deepEqual(D.shiftMonth({ year: 2026, month: 1 }, -1), { year: 2025, month: 12 });
});

test('datas: formatação', () => {
  assert.equal(D.formatMinutes(45), '45 min');
  assert.equal(D.formatMinutes(60), '1h');
  assert.equal(D.formatMinutes(90), '1h30');
  assert.equal(D.formatLong('2026-12-18'), 'Sexta-feira, 18 de dezembro');
});

test('sequência atual: hoje ainda aberto não quebra a sequência; hoje estudado soma', () => {
  const logs = [L('2026-12-16'), L('2026-12-17')];
  assert.equal(S.currentStreak(S.logMap(logs), '2026-12-18'), 2);
  assert.equal(S.currentStreak(S.logMap([...logs, L('2026-12-18')]), '2026-12-18'), 3);
  // ontem não estudou → sequência zerada
  assert.equal(S.currentStreak(S.logMap([L('2026-12-16')]), '2026-12-18'), 0);
  // dia marcado como "não estudei" quebra
  assert.equal(S.currentStreak(S.logMap([L('2026-12-15'), X('2026-12-16'), L('2026-12-17')]), '2026-12-18'), 1);
});

test('maior sequência', () => {
  const logs = [L('2026-12-01'), L('2026-12-02'), L('2026-12-03'), L('2026-12-05'), L('2026-12-06'), X('2026-12-07')];
  assert.equal(S.longestStreak(logs), 3);
  assert.equal(S.longestStreak([]), 0);
});

test('dias parados: só conta depois do primeiro registro e informa a sequência perdida', () => {
  const logs = [L('2026-12-10'), L('2026-12-11'), L('2026-12-12'), X('2026-12-13')];
  const m = S.missedRun(S.logMap(logs), logs, '2026-12-16');
  assert.deepEqual(m, { run: 3, prevStreak: 3 }); // 13, 14 e 15 sem estudo; antes disso havia 10, 11 e 12
  assert.deepEqual(S.missedRun(S.logMap([]), [], '2026-12-16'), { run: 0, prevStreak: 0 });
});

test('consistência, horas e linguagem mais estudada', () => {
  const logs = [L('2026-12-14', 60, 'css'), L('2026-12-15', 120, 'python'), X('2026-12-16'), L('2026-12-17', 30, 'python')];
  assert.equal(S.consistency(logs, '2026-12-18'), 60); // 3 de 5 dias desde o 1º registro
  const s = S.computeStats({ logs, projects: [{ status: 'concluido' }, { status: 'ideia' }], today: '2026-12-18' });
  assert.equal(s.totalDays, 3);
  assert.equal(s.totalMinutes, 210);
  assert.equal(s.completedProjects, 1);
  assert.equal(s.topLanguage.key, 'python');
  assert.equal(S.consistency([], '2026-12-18'), null);
  const ms = S.monthStats(logs, { year: 2026, month: 12 }, '2026-12-18');
  assert.equal(ms.productiveDays, 3);
  assert.equal(ms.minutes, 210);
});

test('tipos de dia e intensidade', () => {
  const map = S.logMap([L('2026-12-17', 90), X('2026-12-16')]);
  assert.equal(S.dayKind('2026-12-17', map, '2026-12-18').kind, 'studied');
  assert.equal(S.dayKind('2026-12-16', map, '2026-12-18').kind, 'missed');
  assert.equal(S.dayKind('2026-12-15', map, '2026-12-18').kind, 'unlogged');
  assert.equal(S.dayKind('2026-12-18', map, '2026-12-18').kind, 'today-pending');
  assert.equal(S.dayKind('2026-12-19', map, '2026-12-18').kind, 'future');
  assert.deepEqual([0, 10, 45, 90, 300].map(S.intensity), [0, 1, 2, 3, 4]);
});

test('XP e nível sempre consistentes', () => {
  assert.equal(S.levelInfo(0).level, 1);
  assert.equal(S.levelInfo(199).level, 1);
  assert.equal(S.levelInfo(200).level, 2);
  assert.equal(S.levelInfo(600).level, 3);
  for (let xp = 0; xp < 5000; xp += 37) {
    const i = S.levelInfo(xp);
    assert.ok(i.into >= 0 && i.into < i.needed, `xp ${xp}`);
  }
  assert.ok(S.computeXp({ logs: [L('2026-12-17', 60)], projects: [] }) > 0);
});

// ── Chara ───────────────────────────────────────────────────────────────────
test('Chara: dia sem estudar → cobra no dia seguinte, com falas e complemento', () => {
  const logs = [L('2026-12-15'), L('2026-12-16'), L('2026-12-17')]; // hoje é 19 → 18 foi perdido
  const ctx = baseCtx({ logs, today: '2026-12-19' });
  assert.equal(ctx.missed.run, 1);
  const g = C.greeting(ctx, {});
  assert.match(g.text, /Desse jeito|Espero que amanhã|Quero ver você provar|Hoje ainda dá tempo/);
  assert.notEqual(g.mood, 'happy');
  assert.match(g.title, /Gabriel/);
});

test('Chara: vários dias parados mencionam a quantidade; sequência perdida é citada', () => {
  const logs = [L('2026-12-10'), L('2026-12-11'), L('2026-12-12')];
  const g = C.greeting(baseCtx({ logs, today: '2026-12-15' }), {});
  assert.match(g.text, /\b2 dias\b/);
  const long = C.greeting(baseCtx({ logs, today: '2026-12-20' }), {});
  assert.match(long.text, /7 dias|\b7\b/);
  assert.equal(long.mood, 'angry');
});

test('Chara: estudou hoje → elogio disfarçado; saudação é estável durante o dia', () => {
  const logs = [L('2026-12-17'), L('2026-12-18')];
  const ctx = baseCtx({ logs });
  const a = C.greeting(ctx, {});
  const b = C.greeting(ctx, {});
  assert.equal(a.text, b.text);
  assert.match(a.text, /2 dias seguidos/);
  assert.equal(a.mood, 'blush');
});

test('Chara: sem histórico → pede o primeiro registro', () => {
  const g = C.greeting(baseCtx({ logs: [] }), {});
  assert.match(g.text, /primeiro dia/i);
});

test('Chara: reação ao registro — comemora marco de sequência uma única vez', () => {
  const logs = [L('2026-12-16'), L('2026-12-17'), L('2026-12-18', 45)];
  const ctx = baseCtx({ logs });
  const mem = {};
  const args = { prev: null, log: logs[2], before: { totalDays: 2, missedRun: 0 }, ctx };
  const r1 = C.onLog(args, mem);
  assert.match(r1.text, /3 dias seguidos\. Hmph, tá virando hábito/);
  assert.equal(r1.mood, 'happy');
  const r2 = C.onLog({ ...args, prev: null }, mem);
  assert.doesNotMatch(r2.text, /tá virando hábito/);
});

test('Chara: primeiro registro, volta após pausa, sessão longa e curta', () => {
  const first = C.onLog({ prev: null, log: L('2026-12-18', 40), before: { totalDays: 0, missedRun: 0 }, ctx: baseCtx({ logs: [L('2026-12-18', 40)] }) }, {});
  assert.match(first.text, /Primeiro registro|primeiro dia|jogo começou/i);
  const back = C.onLog({ prev: null, log: L('2026-12-18', 40), before: { totalDays: 5, missedRun: 4 }, ctx: baseCtx({ logs: [L('2026-12-10'), L('2026-12-18', 40)] }) }, {});
  assert.match(back.text, /4 dias|Bem-vindo de volta/);
  const long = C.onLog({ prev: null, log: L('2026-12-18', 150), before: { totalDays: 5, missedRun: 0 }, ctx: baseCtx({ logs: [L('2026-12-17'), L('2026-12-18', 150)] }) }, {});
  assert.match(long.text, /2h30/);
  const short = C.onLog({ prev: null, log: L('2026-12-18', 10), before: { totalDays: 5, missedRun: 0 }, ctx: baseCtx({ logs: [L('2026-12-17'), L('2026-12-18', 10)] }) }, {});
  assert.match(short.text, /10 min/);
});

test('Chara: registrar "não estudei" gera reação triste, e no passado usa outra fala', () => {
  const today = C.onLog({ prev: null, log: X('2026-12-18'), before: { totalDays: 3, missedRun: 0 }, ctx: baseCtx({ logs: [X('2026-12-18')] }) }, {});
  assert.equal(today.mood, 'sad');
  assert.match(today.text, /hoje/i);
  const past = C.onLog({ prev: null, log: X('2026-12-16'), before: { totalDays: 3, missedRun: 0 }, ctx: baseCtx({ logs: [X('2026-12-16')] }) }, {});
  assert.doesNotMatch(past.text, /hoje/i);
});

test('Chara: metas (marcos, conclusão, queda) e projetos', () => {
  const ctx = baseCtx();
  const goal = { key: 'python', name: 'Python' };
  assert.match(C.onGoal({ goal, from: 20, to: 55, ctx }, {}).text, /metade/);
  assert.match(C.onGoal({ goal, from: 90, to: 100, ctx }, {}).text, /100%/);
  assert.match(C.onGoal({ goal, from: 50, to: 40, ctx }, {}).text, /Diminuiu/);
  assert.equal(C.onGoal({ goal, from: 50, to: 50, ctx }, {}), null);
  assert.match(C.onProject({ kind: 'added', project: { name: 'App' }, ctx }, {}).text, /App/);
  assert.match(C.onProject({ kind: 'evaluated', project: { name: 'App' }, score: 8.5, ctx }, {}).text, /8,5/);
  assert.match(C.onProject({ kind: 'no-key', ctx }, {}).text, /ANTHROPIC_API_KEY/);
});

test('Chara: usa o tratamento escolhido (ele/ela/neutro) e o nome', () => {
  const t = 'Você será {prog}, {nome}.';
  assert.equal(C.fill(t, { gender: 'm', name: 'Gabi' }), 'Você será programador, Gabi.');
  assert.equal(C.fill(t, { gender: 'f', name: 'Gabi' }), 'Você será programadora, Gabi.');
  assert.equal(C.fill(t, { gender: 'n', name: 'Gabi' }), 'Você será programador(a), Gabi.');
});

test('Chara: não repete as mesmas falas em sequência', () => {
  const mem = {};
  const seen = new Set();
  for (let i = 0; i < 6; i++) seen.add(C.motivate(baseCtx(), mem).text);
  assert.ok(seen.size >= 5);
});

test('Chara (chat): desculpas, desânimo e crise são tratados de formas diferentes', () => {
  const ctx = baseCtx({ logs: [L('2026-12-17')] });
  assert.equal(C.reply('hoje estou cansado', ctx, {}).mood, 'angry');
  const sad = C.reply('não consigo aprender isso', ctx, {});
  assert.match(sad.text, /frustrante|Respira/);
  assert.doesNotMatch(sad.text, /incompetente|procrastin/i);
  const crisis = C.reply('às vezes penso em me matar', ctx, {});
  assert.match(crisis.text, /188/);
  assert.match(crisis.text, /192/);
  assert.doesNotMatch(crisis.text, /Hmph|incompetente|procrastin/i);
  assert.match(C.reply('como estou?', ctx, {}).text, /Sequência atual/);
  assert.equal(C.reply('   ', ctx, {}), null);
});
