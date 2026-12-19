// Estado central do painel. A fonte da verdade é o servidor (SQLite); aqui fica só uma cópia para desenhar a tela.
import { api } from './lib/api.js';
import { diffDays, formatShort, todayKey, monthOf } from './lib/dates.js';
import { computeStats, lastStudiedDate, logMap, missedRun, studiedOn } from './lib/stats.js';

export const state = {
  loaded: false,
  today: todayKey(),
  goals: [],
  logs: [],
  projects: [],
  meta: {},
  aiConfigured: false,
  // visões
  weekAnchor: todayKey(), // qualquer dia da semana exibida
  month: monthOf(todayKey()),
};

const listeners = new Set();
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export const emit = () => listeners.forEach((fn) => fn(state));

export async function load() {
  const data = await api.state();
  state.goals = data.goals;
  state.logs = data.logs;
  state.projects = data.projects;
  state.meta = data.meta || {};
  state.aiConfigured = data.aiConfigured;
  state.today = todayKey();
  state.loaded = true;
  emit();
}

// ── mutações locais (depois que o servidor confirmou) ───────────────────────
export function setLog(log) {
  const i = state.logs.findIndex((l) => l.date === log.date);
  if (i === -1) state.logs.push(log);
  else state.logs[i] = log;
  state.logs.sort((a, b) => (a.date < b.date ? -1 : 1));
  emit();
}
export function removeLog(date) {
  state.logs = state.logs.filter((l) => l.date !== date);
  emit();
}
export function setGoal(goal) {
  state.goals = state.goals.map((g) => (g.id === goal.id ? goal : g));
  emit();
}
export function setProject(project) {
  const i = state.projects.findIndex((p) => p.id === project.id);
  if (i === -1) state.projects.unshift(project);
  else state.projects[i] = project;
  emit();
}
export function removeProject(id) {
  state.projects = state.projects.filter((p) => p.id !== id);
  emit();
}

export const profile = () => ({ name: '', gender: 'n', ...(state.meta.profile || {}) });
export const hasProfile = () => Boolean(state.meta.profile?.name);

export function setMeta(key, value) {
  state.meta[key] = value;
  return api.putMeta(key, value);
}

// ── contexto que alimenta a Chara ───────────────────────────────────────────
function relativeDay(today, date) {
  const d = diffDays(today, date);
  if (d === 0) return 'hoje';
  if (d === 1) return 'ontem';
  return `${formatShort(date)} (há ${d} dias)`;
}

export function buildCtx(now = new Date()) {
  const { today, logs, projects, goals } = state;
  const map = logMap(logs);
  const last = lastStudiedDate(logs);
  const p = profile();
  return {
    name: p.name,
    gender: p.gender,
    today,
    hour: now.getHours(),
    logs,
    goals,
    projects,
    stats: computeStats({ logs, projects, today }),
    missed: missedRun(map, logs, today),
    studiedToday: studiedOn(map, today),
    lastStudied: last,
    lastStudiedLabel: last ? relativeDay(today, last) : null,
  };
}

// Quantos dias estudados por linguagem (alimenta o cartão de cada meta).
export function daysByLanguage() {
  const out = {};
  for (const l of state.logs) if (l.studied === 1 && l.language) out[l.language] = (out[l.language] || 0) + 1;
  return out;
}
