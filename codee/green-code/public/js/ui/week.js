// NOSSA SEMANA: sete dias, segunda a domingo, cada um clicável.
import { addDays, dayNumber, formatMinutes, formatShort, weekDays, WEEKDAYS_SHORT } from '../lib/dates.js';
import { languageLabel, logMap } from '../lib/stats.js';
import { state, emit } from '../store.js';
import { openDay } from './day-dialog.js';
import { describe, kindFor } from './day-kind.js';
import { html, mount } from './dom.js';
import { icon } from './icons.js';

let root;

export function initWeek(el) {
  root = el;
  root.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-week]');
    if (nav) {
      const a = nav.dataset.week;
      state.weekAnchor = a === 'today' ? state.today : addDays(state.weekAnchor, a === 'prev' ? -7 : 7);
      emit();
      return;
    }
    const day = e.target.closest('[data-date]');
    if (day) openDay(day.dataset.date);
  });
}

export function renderWeek() {
  const map = logMap(state.logs);
  const days = weekDays(state.weekAnchor);
  const cells = days.map((key, i) => ({ key, i, info: kindFor(key, map, state.today, state.logs) }));
  const studied = cells.filter((c) => c.info.log?.studied === 1);
  const minutes = studied.reduce((s, c) => s + c.info.log.minutes, 0);
  const isCurrent = days.includes(state.today);

  mount(root, html`
    <div class="section-head with-actions">
      <div>
        <h2>NOSSA SEMANA</h2>
        <p>Semana de ${formatShort(days[0])} a ${formatShort(days[6])}. Toque num dia para registrar o que fizemos.</p>
      </div>
      <div class="nav-group" role="group" aria-label="Navegar entre semanas">
        <button class="icon-btn" type="button" data-week="prev" aria-label="Semana anterior">${icon('left', 18)}</button>
        <button class="btn btn-ghost btn-sm" type="button" data-week="today" ${isCurrent ? 'disabled' : ''}>Esta semana</button>
        <button class="icon-btn" type="button" data-week="next" aria-label="Próxima semana">${icon('right', 18)}</button>
      </div>
    </div>

    <div class="week-grid">
      ${cells.map(({ key, i, info }) => {
        const { kind, log } = info;
        const isToday = key === state.today;
        return html`
          <button type="button" class="day day-${kind} ${isToday ? 'is-today' : ''}" data-date="${key}" aria-label="${describe(key, info)}" ${isToday ? 'aria-current="date"' : ''}>
            <span class="day-name">${WEEKDAYS_SHORT[i]}</span>
            <span class="day-num">${dayNumber(key)}</span>
            <span class="day-mark" aria-hidden="true">${markIcon(kind)}</span>
            <span class="day-detail">${detail(kind, log)}</span>
            ${isToday ? html`<span class="today-tag">HOJE</span>` : ''}
          </button>`;
      })}
    </div>

    <p class="week-summary">
      ${icon('target', 16)}
      <strong>${studied.length}</strong> de 7 dias estudados nesta semana
      ${minutes ? html` · <strong>${formatMinutes(minutes)}</strong> de código` : ''}
    </p>
  `);
}

function markIcon(kind) {
  if (kind === 'studied' || kind === 'today-studied') return icon('check', 22);
  if (kind === 'missed' || kind === 'today-missed') return icon('x', 22);
  if (kind === 'today-pending') return icon('plus', 22);
  return '';
}

function detail(kind, log) {
  if (log?.studied) return html`<span class="d-lang">${languageLabel(log.language)}</span> <span class="d-time">${formatMinutes(log.minutes)}</span>`;
  if (kind === 'missed' || kind === 'today-missed') return 'Não estudei';
  if (kind === 'unlogged') return 'Sem registro';
  if (kind === 'today-pending') return 'Registrar';
  return '';
}
