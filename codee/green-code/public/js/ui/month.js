// NOSSO MÊS: calendário completo com tons de verde pela produtividade e resumo do mês.
import { dayNumber, formatHours, formatMinutes, MONTHS, monthGrid, monthOf, shiftMonth, WEEKDAYS_SHORT } from '../lib/dates.js';
import { logMap, monthStats } from '../lib/stats.js';
import { emit, state } from '../store.js';
import { openDay } from './day-dialog.js';
import { describe, kindFor, toneOf } from './day-kind.js';
import { html, mount } from './dom.js';
import { icon } from './icons.js';

let root;

export function initMonth(el) {
  root = el;
  root.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-month]');
    if (nav) {
      const a = nav.dataset.month;
      state.month = a === 'today' ? monthOf(state.today) : shiftMonth(state.month, a === 'prev' ? -1 : 1);
      emit();
      return;
    }
    const day = e.target.closest('[data-date]');
    if (day) openDay(day.dataset.date);
  });
}

export function renderMonth() {
  const { year, month } = state.month;
  const map = logMap(state.logs);
  const weeks = monthGrid(year, month);
  const ms = monthStats(state.logs, state.month, state.today);
  const isCurrent = monthOf(state.today).year === year && monthOf(state.today).month === month;

  const missedDays = weeks.flat().filter((k) => {
    if (!k) return false;
    const { kind } = kindFor(k, map, state.today, state.logs);
    return kind === 'missed' || kind === 'unlogged';
  }).length;

  mount(root, html`
    <div class="section-head with-actions">
      <div>
        <h2>NOSSO MÊS</h2>
        <p>Quanto mais escuro o verde, mais tempo de código naquele dia.</p>
      </div>
      <div class="nav-group" role="group" aria-label="Navegar entre meses">
        <button class="icon-btn" type="button" data-month="prev" aria-label="Mês anterior">${icon('left', 18)}</button>
        <strong class="month-label" aria-live="polite">${MONTHS[month - 1]} ${year}</strong>
        <button class="icon-btn" type="button" data-month="next" aria-label="Próximo mês">${icon('right', 18)}</button>
        <button class="btn btn-ghost btn-sm" type="button" data-month="today" ${isCurrent ? 'disabled' : ''}>Hoje</button>
      </div>
    </div>

    <div class="month-layout">
      <div class="month-cal" role="grid" aria-label="${MONTHS[month - 1]} de ${year}">
        <div class="month-head" role="row">${WEEKDAYS_SHORT.map((d) => html`<span role="columnheader">${d}</span>`)}</div>
        ${weeks.map((week) => html`
          <div class="month-week" role="row">
            ${week.map((key) => {
              if (!key) return html`<span class="mday empty" role="gridcell"></span>`;
              const info = kindFor(key, map, state.today, state.logs);
              const tone = toneOf(info.log);
              return html`
                <button type="button" role="gridcell" class="mday mday-${info.kind} tone-${tone} ${key === state.today ? 'is-today' : ''}" data-date="${key}" aria-label="${describe(key, info)}">
                  <span class="mday-num">${dayNumber(key)}</span>
                  ${info.log?.studied ? html`<span class="mday-min">${formatMinutes(info.log.minutes)}</span>` : ''}
                  ${info.kind === 'missed' || info.kind === 'today-missed' ? html`<span class="mday-flag" aria-hidden="true">${icon('x', 12)}</span>` : ''}
                </button>`;
            })}
          </div>`)}
        <div class="legend" aria-label="Legenda">
          <span class="legend-item"><i class="sw tone-0"></i> sem estudo</span>
          <span class="legend-ramp"><i class="sw tone-1"></i><i class="sw tone-2"></i><i class="sw tone-3"></i><i class="sw tone-4"></i> menos → mais tempo</span>
          <span class="legend-item"><i class="sw sw-missed"></i> marcou que não estudou</span>
        </div>
      </div>

      <dl class="month-stats">
        <div class="mstat"><dt>${icon('check', 16)} Dias produtivos</dt><dd>${ms.productiveDays}<small> de ${ms.daysInMonth}</small></dd></div>
        <div class="mstat"><dt>${icon('moon', 16)} Dias sem estudo</dt><dd>${missedDays}</dd></div>
        <div class="mstat"><dt>${icon('clock', 16)} Horas estudadas</dt><dd>${formatHours(ms.minutes)}<small> h</small></dd></div>
        <div class="mstat"><dt>${icon('target', 16)} Consistência</dt><dd>${ms.consistency === null ? '—' : ms.consistency + '%'}</dd></div>
      </dl>
    </div>
  `);
}
