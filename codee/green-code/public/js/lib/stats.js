// Todas as contas do painel (sequências, horas, consistência, XP). São funções puras:
// recebem dados e devolvem números — por isso são fáceis de testar (veja tests/).
import { addDays, diffDays, daysInMonth, monthStartKey, monthEndKey, weekStart } from './dates.js';

export const LANGUAGE_LABELS = { javascript: 'JavaScript', python: 'Python', html: 'HTML', css: 'CSS', outro: 'Outro' };
export const languageLabel = (k) => LANGUAGE_LABELS[k] || k || '—';

export const logMap = (logs) => new Map(logs.map((l) => [l.date, l]));
export const studiedOn = (map, key) => map.get(key)?.studied === 1;

export const firstLogDate = (logs) => (logs.length ? logs.reduce((m, l) => (l.date < m ? l.date : m), logs[0].date) : null);

// Sequência atual: o dia de hoje ainda pode acontecer, então se hoje ainda não foi
// registrado a sequência continua viva a partir de ontem.
export function currentStreak(map, today) {
  let cursor = studiedOn(map, today) ? today : addDays(today, -1);
  let n = 0;
  while (studiedOn(map, cursor)) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function longestStreak(logs) {
  const days = logs.filter((l) => l.studied === 1).map((l) => l.date).sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of days) {
    run = prev && diffDays(d, prev) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

// Quantos dias seguidos (terminando ONTEM) sem estudar, contando só a partir do 1º registro.
// Devolve também o tamanho da sequência que existia antes da pausa.
export function missedRun(map, logs, today) {
  const start = firstLogDate(logs);
  if (!start) return { run: 0, prevStreak: 0 };
  let cursor = addDays(today, -1);
  let run = 0;
  while (cursor >= start && !studiedOn(map, cursor)) {
    run++;
    cursor = addDays(cursor, -1);
  }
  let prevStreak = 0;
  while (run > 0 && studiedOn(map, cursor)) {
    prevStreak++;
    cursor = addDays(cursor, -1);
  }
  return { run, prevStreak };
}

export function lastStudiedDate(logs) {
  let last = null;
  for (const l of logs) if (l.studied === 1 && (!last || l.date > last)) last = l.date;
  return last;
}

export function byLanguage(logs) {
  const out = {};
  for (const l of logs) {
    if (l.studied !== 1 || !l.language) continue;
    const e = (out[l.language] ||= { minutes: 0, days: 0 });
    e.minutes += l.minutes;
    e.days += 1;
  }
  return out;
}

export function topLanguage(logs) {
  const entries = Object.entries(byLanguage(logs));
  if (!entries.length) return null;
  entries.sort((a, b) => b[1].minutes - a[1].minutes || b[1].days - a[1].days);
  return { key: entries[0][0], ...entries[0][1] };
}

// Consistência = dias estudados ÷ dias decorridos desde o primeiro registro (hoje incluso).
export function consistency(logs, today, from = null, to = today) {
  const start0 = firstLogDate(logs);
  if (!start0) return null;
  const start = from && from > start0 ? from : start0;
  const end = to < today ? to : today;
  if (end < start) return null;
  const elapsed = diffDays(end, start) + 1;
  const studied = logs.filter((l) => l.studied === 1 && l.date >= start && l.date <= end).length;
  return Math.round((studied / elapsed) * 100);
}

export function computeStats({ logs, projects, today }) {
  const map = logMap(logs);
  const studied = logs.filter((l) => l.studied === 1);
  const minutes = studied.reduce((s, l) => s + l.minutes, 0);
  return {
    totalDays: studied.length,
    currentStreak: currentStreak(map, today),
    longestStreak: longestStreak(logs),
    totalMinutes: minutes,
    completedProjects: projects.filter((p) => p.status === 'concluido').length,
    consistency: consistency(logs, today),
    topLanguage: topLanguage(logs),
    byLanguage: byLanguage(logs),
  };
}

export function monthStats(logs, { year, month }, today) {
  const from = monthStartKey(year, month);
  const to = monthEndKey(year, month);
  const inMonth = logs.filter((l) => l.date >= from && l.date <= to && l.studied === 1);
  return {
    productiveDays: inMonth.length,
    minutes: inMonth.reduce((s, l) => s + l.minutes, 0),
    consistency: consistency(logs, today, from, to),
    daysInMonth: daysInMonth(year, month),
  };
}

// Tipo visual de cada dia.
export function dayKind(key, map, today) {
  const log = map.get(key);
  if (key > today) return { kind: 'future', log: null };
  if (key === today) {
    if (!log) return { kind: 'today-pending', log: null };
    return { kind: log.studied ? 'today-studied' : 'today-missed', log };
  }
  if (!log) return { kind: 'unlogged', log: null }; // passou sem registro = não estudou
  return { kind: log.studied ? 'studied' : 'missed', log };
}

// 0 = nada … 4 = muito. Usado nos tons de verde do calendário e do mapa de calor.
export function intensity(minutes) {
  if (!minutes || minutes <= 0) return 0;
  if (minutes < 30) return 1;
  if (minutes < 60) return 2;
  if (minutes < 120) return 3;
  return 4;
}

export function lastNDays(logs, today, n) {
  const map = logMap(logs);
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, -(n - 1 - i));
    const l = map.get(date);
    return { date, minutes: l?.studied ? l.minutes : 0, studied: l?.studied === 1, language: l?.language || null };
  });
}

// Semanas (colunas) × 7 dias, terminando na semana atual.
export function heatmapWeeks(logs, today, weeks = 12) {
  const map = logMap(logs);
  const start = addDays(weekStart(today), -(weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(start, w * 7 + d);
      const l = map.get(date);
      return { date, future: date > today, minutes: l?.studied ? l.minutes : 0 };
    }),
  );
}

export function minutesInRange(logs, from, to) {
  return logs.filter((l) => l.studied === 1 && l.date >= from && l.date <= to).reduce((s, l) => s + l.minutes, 0);
}

// ── XP e nível (a parte "jogo") ────────────────────────────────────────────
// XP não é guardado: é sempre calculado a partir dos registros, então nunca fica fora de sincronia.
export const xpForLevel = (level) => 100 * level * (level - 1); // nível 1 = 0, 2 = 200, 3 = 600, 4 = 1200…

export function computeXp({ logs, projects }) {
  const days = logs.filter((l) => l.studied === 1).map((l) => l).sort((a, b) => (a.date < b.date ? -1 : 1));
  let xp = 0;
  let run = 0;
  let prev = null;
  for (const l of days) {
    run = prev && diffDays(l.date, prev) === 1 ? run + 1 : 1;
    prev = l.date;
    xp += 40 + l.minutes + Math.min(run, 14) * 3;
  }
  xp += projects.filter((p) => p.status === 'concluido').length * 250;
  xp += projects.filter((p) => p.evaluation).length * 30;
  return xp;
}

export function levelInfo(xp) {
  const level = Math.max(1, Math.floor((1 + Math.sqrt(1 + xp / 25)) / 2));
  const floor = xpForLevel(level);
  const ceil = xpForLevel(level + 1);
  return { xp, level, into: xp - floor, needed: ceil - floor, ratio: (xp - floor) / (ceil - floor) };
}
