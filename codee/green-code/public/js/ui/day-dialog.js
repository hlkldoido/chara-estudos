// Janela para registrar / editar / excluir um dia. Usada pelo calendário semanal e pelo mensal.
import { deleteLog, saveLog } from '../actions.js';
import { formatLong, formatMinutes } from '../lib/dates.js';
import { LANGUAGE_LABELS } from '../lib/stats.js';
import { state } from '../store.js';
import { $, html, mount } from './dom.js';
import { icon } from './icons.js';

const QUICK_MINUTES = [15, 30, 45, 60, 90, 120];
let dialog;

export function initDayDialog(el) {
  dialog = el;
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close(); // clique no fundo escuro fecha
  });
}

export function openDay(date) {
  const existing = state.logs.find((l) => l.date === date) || null;
  const future = date > state.today;
  const studied = existing ? existing.studied === 1 : true;
  const language = existing?.language || lastLanguage() || 'javascript';
  const minutes = existing?.minutes || 30;
  const isToday = date === state.today;

  mount(dialog, html`
    <form method="dialog" class="dlg-form" id="day-form" novalidate>
      <header class="dlg-head">
        <div>
          <p class="dlg-kicker">${isToday ? 'Hoje' : future ? 'Dia futuro' : existing ? 'Editar registro' : 'Novo registro'}</p>
          <h3>${formatLong(date)}</h3>
        </div>
        <button class="icon-btn" type="button" data-close aria-label="Fechar">${icon('x', 18)}</button>
      </header>

      ${future ? html`
        <p class="dlg-note">Este dia ainda não chegou. Volte quando ele acontecer para registrar o que você estudou.</p>
        <footer class="dlg-foot"><button class="btn btn-ghost" type="button" data-close>Entendi</button></footer>
      ` : html`
        <fieldset class="seg" aria-label="Você estudou neste dia?">
          <input type="radio" name="studied" id="st-yes" value="1" ${studied ? 'checked' : ''}>
          <label for="st-yes">${icon('check', 16)} Estudei / Programei</label>
          <input type="radio" name="studied" id="st-no" value="0" ${!studied ? 'checked' : ''}>
          <label for="st-no">${icon('moon', 16)} Não estudei</label>
        </fieldset>

        <div class="dlg-fields" data-when="studied">
          <div class="field">
            <label for="day-lang">Linguagem</label>
            <select id="day-lang" name="language">
              ${Object.entries(LANGUAGE_LABELS).map(([k, v]) => html`<option value="${k}" ${k === language ? 'selected' : ''}>${v}</option>`)}
            </select>
          </div>
          <div class="field">
            <label for="day-min">Tempo dedicado (minutos)</label>
            <input id="day-min" name="minutes" type="number" min="1" max="1440" step="1" inputmode="numeric" value="${minutes}">
            <div class="chips" role="group" aria-label="Atalhos de tempo">
              ${QUICK_MINUTES.map((m) => html`<button type="button" class="chip" data-min="${m}">${formatMinutes(m)}</button>`)}
            </div>
          </div>
        </div>

        <div class="field">
          <label for="day-notes">O que fizemos neste dia?</label>
          <textarea id="day-notes" name="notes" rows="4" maxlength="2000" placeholder="Ex.: laços for e while em Python, exercícios 1 a 5...">${existing?.notes || ''}</textarea>
        </div>

        <p class="form-error" id="day-error" role="alert" hidden></p>

        <footer class="dlg-foot">
          ${existing ? html`<button class="btn btn-danger" type="button" data-delete>${icon('trash', 16)} Excluir registro</button>` : ''}
          <span class="spacer"></span>
          <button class="btn btn-ghost" type="button" data-close>Cancelar</button>
          <button class="btn btn-lime" type="submit">Salvar</button>
        </footer>
      `}
    </form>
  `);

  const form = $('#day-form', dialog);
  const toggle = () => {
    const yes = form.elements.studied?.value !== '0';
    $('[data-when="studied"]', dialog)?.toggleAttribute('hidden', !yes);
  };
  toggle();

  form.addEventListener('change', (e) => e.target.name === 'studied' && toggle());
  form.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close]')) return dialog.close();
    const chip = e.target.closest('[data-min]');
    if (chip) {
      form.elements.minutes.value = chip.dataset.min;
      return;
    }
    if (e.target.closest('[data-delete]')) {
      if (await deleteLog(date)) dialog.close();
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const yes = form.elements.studied.value === '1';
    const errBox = $('#day-error', dialog);
    errBox.hidden = true;
    const minutes = Number(form.elements.minutes?.value);
    if (yes && (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)) {
      errBox.textContent = 'Informe o tempo em minutos, entre 1 e 1440.';
      errBox.hidden = false;
      form.elements.minutes.focus();
      return;
    }
    const payload = yes
      ? { studied: true, language: form.elements.language.value, minutes, notes: form.elements.notes.value }
      : { studied: false, notes: form.elements.notes.value };
    if (await saveLog(date, payload)) dialog.close();
  });

  dialog.showModal();
}

// Sugere a linguagem do último dia estudado (menos cliques).
function lastLanguage() {
  const last = [...state.logs].reverse().find((l) => l.studied === 1 && l.language);
  return last?.language;
}
