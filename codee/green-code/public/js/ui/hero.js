// Saudação personalizada da Chara + nível (XP) + atalho para registrar o dia de hoje.
import { greeting } from '../lib/chara.js';
import { formatLong } from '../lib/dates.js';
import { computeXp, levelInfo } from '../lib/stats.js';
import { buildCtx, state } from '../store.js';
import { avatarSvg } from './avatar.js';
import { charaMem, seedLog } from './chara-ui.js';
import { openDay } from './day-dialog.js';
import { $, html, mount, reducedMotion } from './dom.js';
import { icon } from './icons.js';

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
let root;
let lastKey = '';
let typer;

export function initHero(el) {
  root = el;
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-today]')) openDay(state.today);
  });
}

export function renderHero() {
  const ctx = buildCtx();
  const g = greeting(ctx, charaMem());
  const xp = levelInfo(computeXp({ logs: state.logs, projects: state.projects }));
  const key = [g.text, g.title, g.mood].join('|');
  const changed = key !== lastKey;
  const streak = ctx.stats.currentStreak;
  const todayLabel = ctx.studiedToday ? 'Editar o dia de hoje' : 'Registrar hoje';

  mount(root, html`
    <div class="hero-inner">
      <div class="hero-portrait" aria-hidden="true">
        <div class="portrait-frame"><span data-mood="${g.mood}">${{ __raw: avatarSvg() }}</span></div>
      </div>
      <div class="hero-main">
        <p class="hero-date">${cap(formatLong(state.today))}</p>
        <h1 class="hero-title">${g.title}</h1>
        <div class="bubble" role="status">
          <span class="bubble-name">Chara</span>
          <p id="hero-text">${changed && !reducedMotion() ? '' : g.text}</p>
        </div>
        <div class="hero-meta">
          <div class="level" title="${xp.into} de ${xp.needed} XP para o próximo nível">
            <span class="level-badge">LV ${xp.level}</span>
            <span class="level-bar" role="progressbar" aria-label="Experiência até o próximo nível" aria-valuemin="0" aria-valuemax="${xp.needed}" aria-valuenow="${xp.into}"><i style="width:${Math.round(xp.ratio * 100)}%"></i></span>
            <span class="level-xp">${xp.into}/${xp.needed} XP</span>
          </div>
          <span class="streak-chip ${streak ? 'on' : ''}">${icon('flame', 16)} ${streak} ${streak === 1 ? 'dia' : 'dias'} seguidos</span>
          <button class="btn btn-lime" type="button" data-today>${icon(ctx.studiedToday ? 'edit' : 'plus', 16)} ${todayLabel}</button>
        </div>
      </div>
    </div>
  `);

  if (changed) {
    lastKey = key;
    seedLog({ text: g.text, mood: g.mood });
    typeOut($('#hero-text', root), g.text);
  }
}

function typeOut(el, text) {
  clearInterval(typer);
  if (!el || reducedMotion()) return;
  let i = 0;
  typer = setInterval(() => {
    i += 2;
    el.textContent = text.slice(0, i);
    if (i >= text.length) clearInterval(typer);
  }, 18);
}
