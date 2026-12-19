// Ponto de entrada: liga as seções ao estado e cuida dos "pequenos momentos" da Chara.
import { ambient, sectionLine } from './lib/chara.js';
import { todayKey, monthOf } from './lib/dates.js';
import { computeXp, levelInfo } from './lib/stats.js';
import { buildCtx, emit, hasProfile, load, state, subscribe } from './store.js';
import { charaMem, initFloat, initPanel, msSinceLastSay, say } from './ui/chara-ui.js';
import { initDayDialog } from './ui/day-dialog.js';
import { $, html, initTooltip, mount } from './ui/dom.js';
import { initGoals, renderGoals } from './ui/goals.js';
import { initHero, renderHero } from './ui/hero.js';
import { initMonth, renderMonth } from './ui/month.js';
import { initProfileDialog, maybeAskProfile } from './ui/profile-dialog.js';
import { initProjects, renderProjects } from './ui/projects.js';
import { initStats, renderStats } from './ui/stats.js';
import { initWeek, renderWeek } from './ui/week.js';

const renderers = [renderHero, renderGoals, renderWeek, renderMonth, renderStats, renderProjects, renderTopbar];

function renderTopbar() {
  const chip = $('#topbar-level');
  if (!chip) return;
  const xp = levelInfo(computeXp({ logs: state.logs, projects: state.projects }));
  chip.textContent = `LV ${xp.level}`;
  chip.title = `${xp.into}/${xp.needed} XP para o próximo nível`;
}

function renderAll() {
  // Uma seção com defeito não derruba as outras.
  for (const fn of renderers) {
    try {
      fn();
    } catch (err) {
      console.error(`Erro em ${fn.name}:`, err);
    }
  }
}

function showLoadError(message) {
  mount($('#conteudo'), html`
    <section class="section load-error">
      <h2>Não consegui abrir seus dados</h2>
      <p>${message}</p>
      <p class="hint">Confira se o servidor está rodando (<code>npm start</code>) e abra o endereço mostrado no terminal.</p>
      <button class="btn btn-lime" type="button" id="retry">Tentar de novo</button>
    </section>`);
  $('#retry').addEventListener('click', () => location.reload());
}

// A Chara comenta cada seção na primeira vez que ela aparece na tela (uma vez por visita).
function watchSections() {
  const seen = new Set();
  const started = Date.now();
  const keyOf = { metas: 'metas', semana: 'semana', mes: 'mes', stats: 'stats', projetos: 'projetos' };
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const id = entry.target.id;
      if (!entry.isIntersecting || seen.has(id)) continue;
      if (Date.now() - started < 8000 || msSinceLastSay() < 12000) continue; // não atropela outra fala
      if (document.querySelector('dialog[open]')) continue;
      seen.add(id);
      say(sectionLine(keyOf[id], buildCtx()), { log: false });
    }
  }, { threshold: 0.45 });
  Object.keys(keyOf).forEach((id) => {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  });
}

// Comentário espontâneo de vez em quando, baseado no que está acontecendo agora.
function startAmbient() {
  setInterval(() => {
    if (document.visibilityState !== 'visible' || document.querySelector('dialog[open]')) return;
    if (msSinceLastSay() < 150000 || !hasProfile()) return;
    say(ambient(buildCtx(), charaMem()), { log: true });
  }, 60000);
}

// Virou o dia com a página aberta? Atualiza tudo (a Chara cobra o dia que passou).
function watchMidnight() {
  const check = () => {
    const now = todayKey();
    if (now === state.today) return;
    const wasCurrentWeek = state.weekAnchor === state.today || state.weekAnchor.slice(0, 7) === state.today.slice(0, 7);
    state.today = now;
    if (wasCurrentWeek) state.weekAnchor = now;
    state.month = monthOf(now);
    emit();
  };
  setInterval(check, 20000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
}

// Quem já usa o painel descobre que dá para arrastar a Chara (uma vez só, neste navegador).
function hintDrag() {
  if (!hasProfile()) return; // no primeiro acesso a dica vem junto com as boas-vindas
  try {
    if (localStorage.getItem('greencode.chara.hint')) return;
    localStorage.setItem('greencode.chara.hint', '1');
  } catch { return; }
  setTimeout(() => say({ text: 'Novidade: agora eu fico na tela. Pode me arrastar para onde eu atrapalhar menos.', mood: 'smug' }, { log: false }), 4000);
}

async function main() {
  initTooltip();
  initHero($('#topo'));
  initGoals($('#metas'));
  initWeek($('#semana'));
  initMonth($('#mes'));
  initStats($('#stats'));
  initProjects($('#projetos'));
  initPanel($('#chara'));
  initFloat($('#chara-float'));
  initDayDialog($('#day-dialog'));
  initProfileDialog($('#profile-dialog'));

  subscribe(renderAll);
  try {
    await load();
  } catch (err) {
    return showLoadError(err.message);
  }
  maybeAskProfile();
  hintDrag();
  watchSections();
  startAmbient();
  watchMidnight();
}

main();
