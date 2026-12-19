// NOSSAS METAS: quatro objetivos, cada um com progresso editável e salvo automaticamente.
import { updateGoal } from '../actions.js';
import { daysByLanguage, state } from '../store.js';
import { debounce, html, mount } from './dom.js';
import { icon, langIcon } from './icons.js';

let root;
let editingId = null;
let lastSig = '';
const burst = new Map(); // id → progresso antes de começar a mexer (para a Chara comparar)

export function initGoals(el) {
  root = el;

  root.addEventListener('input', (e) => {
    const range = e.target.closest('input[type="range"]');
    if (!range) return;
    const card = range.closest('.goal-card');
    const id = Number(card.dataset.id);
    if (!burst.has(id)) burst.set(id, state.goals.find((g) => g.id === id).progress);
    paint(card, Number(range.value)); // ao vivo, sem esperar o servidor
    commit(id, Number(range.value));
  });

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-goal]');
    if (!t) return;
    const card = t.closest('.goal-card');
    const id = Number(card.dataset.id);
    const goal = state.goals.find((g) => g.id === id);
    const act = t.dataset.goal;
    if (act === 'step') {
      const cur = Number(card.querySelector('input[type="range"]').value);
      const next = Math.max(0, Math.min(100, cur + Number(t.dataset.by)));
      if (next === cur) return;
      if (!burst.has(id)) burst.set(id, goal.progress);
      paint(card, next);
      commit(id, next);
    } else if (act === 'edit') {
      editingId = id;
      lastSig = '';
      render();
      root.querySelector('.goal-name-input')?.select();
    } else if (act === 'cancel') {
      editingId = null;
      lastSig = '';
      render();
    }
  });

  root.addEventListener('submit', async (e) => {
    const form = e.target.closest('.goal-rename');
    if (!form) return;
    e.preventDefault();
    const id = Number(form.closest('.goal-card').dataset.id);
    const name = form.elements.name.value.trim();
    editingId = null;
    lastSig = '';
    if (name && name !== state.goals.find((g) => g.id === id).name) await updateGoal(id, { name });
    else render();
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && editingId) {
      editingId = null;
      lastSig = '';
      render();
    }
  });
}

// Salva 500 ms depois da última mexida (setas do teclado disparam vários eventos seguidos).
const timers = new Map();
function commit(id, value) {
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(async () => {
    const from = burst.get(id);
    burst.delete(id);
    if (from === value) return;
    await updateGoal(id, { progress: value }, from);
  }, 500));
}

// Atualiza barra, número e leitor de tela de um cartão sem recriar o HTML (mantém o foco no controle).
function paint(card, value) {
  card.querySelector('.goal-pct').textContent = `${value}%`;
  card.querySelector('.bar-fill').style.width = `${value}%`;
  const bar = card.querySelector('[role="progressbar"]');
  bar.setAttribute('aria-valuenow', value);
  const range = card.querySelector('input[type="range"]');
  if (Number(range.value) !== value) range.value = value;
  card.classList.toggle('done', value >= 100);
}

export function renderGoals() {
  const days = daysByLanguage();
  const sig = JSON.stringify([state.goals.map((g) => [g.id, g.name]), days, editingId]);
  if (sig === lastSig && root.firstChild) {
    // Só o progresso mudou: pinta no lugar (se o usuário não estiver arrastando).
    state.goals.forEach((g) => {
      const card = root.querySelector(`.goal-card[data-id="${g.id}"]`);
      if (card && !burst.has(g.id)) paint(card, g.progress);
    });
    return;
  }
  lastSig = sig;
  render();
}

function render() {
  const days = daysByLanguage();
  mount(root, html`
    <div class="section-head">
      <h2>NOSSAS METAS</h2>
      <p>Arraste a barra para atualizar o progresso. Tudo é salvo sozinho.</p>
    </div>
    <div class="goal-grid">
      ${state.goals.map((g) => goalCard(g, days[g.key] || 0))}
    </div>
  `);
}

function goalCard(g, studiedDays) {
  const editing = editingId === g.id;
  return html`
    <article class="goal-card ${g.progress >= 100 ? 'done' : ''}" data-id="${g.id}" data-key="${g.key}">
      <header class="goal-head">
        <span class="goal-icon goal-${g.key}">${langIcon(g.key, 30)}</span>
        ${editing ? html`
          <form class="goal-rename">
            <label class="sr-only" for="gn-${g.id}">Nome da meta</label>
            <input id="gn-${g.id}" class="goal-name-input" name="name" value="${g.name}" maxlength="40" required>
            <button class="icon-btn" type="submit" aria-label="Salvar nome">${icon('check', 16)}</button>
            <button class="icon-btn" type="button" data-goal="cancel" aria-label="Cancelar">${icon('x', 16)}</button>
          </form>
        ` : html`
          <h3 class="goal-name">${g.name}</h3>
          <button class="icon-btn" type="button" data-goal="edit" aria-label="Renomear meta ${g.name}">${icon('edit', 16)}</button>
        `}
      </header>
      <div class="goal-pct-row">
        <span class="goal-pct">${g.progress}%</span>
        <span class="goal-done-tag">${icon('trophy', 14)} Concluída</span>
      </div>
      <div class="bar" role="progressbar" aria-label="Progresso em ${g.name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${g.progress}">
        <div class="bar-fill" style="width:${g.progress}%"></div>
        <i class="tick" style="left:25%"></i><i class="tick" style="left:50%"></i><i class="tick" style="left:75%"></i>
      </div>
      <div class="goal-controls">
        <button class="icon-btn" type="button" data-goal="step" data-by="-5" aria-label="Diminuir 5 pontos em ${g.name}">${icon('minus', 16)}</button>
        <input type="range" min="0" max="100" step="1" value="${g.progress}" aria-label="Ajustar progresso de ${g.name}">
        <button class="icon-btn" type="button" data-goal="step" data-by="5" aria-label="Aumentar 5 pontos em ${g.name}">${icon('plus', 16)}</button>
      </div>
      <p class="goal-days">${icon('calendar', 15)} <strong>${studiedDays}</strong> ${studiedDays === 1 ? 'dia estudado' : 'dias estudados'}</p>
    </article>`;
}
