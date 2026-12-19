// Tudo que a Chara faz na tela: balão flutuante, painel de conversa e avatar.
import * as brain from '../lib/chara.js';
import { avatarSvg, heartSvg } from './avatar.js';
import { $, debounce, esc, html, mount, raw, reducedMotion } from './dom.js';
import { icon } from './icons.js';
import { buildCtx, hasProfile, profile, setMeta, state } from '../store.js';

export const charaMem = () => (state.meta.chara ||= {});
const saveMem = debounce(() => setMeta('chara', charaMem()).catch(() => {}), 800);

const view = { mood: 'neutral', messages: [], panelVisible: false, lastSay: 0 };
let panel = null;
let floatBox = null;
let toastTimer;

const MOOD_LABEL = {
  neutral: 'observando',
  smug: 'convencida',
  happy: 'orgulhosa (não conta pra ninguém)',
  blush: 'fingindo que não ligou',
  angry: 'irritada',
  sad: 'decepcionada',
};

// ── falar ───────────────────────────────────────────────────────────────────
// opts.toast: mostra o balão flutuante; opts.log: guarda no histórico do painel.
export function say(msg, { toast = true, log = true } = {}) {
  if (!msg || !msg.text) return;
  view.mood = msg.mood || 'neutral';
  view.lastSay = Date.now();
  if (log) {
    view.messages.push({ from: 'chara', text: msg.text, mood: view.mood });
    if (view.messages.length > 60) view.messages.shift();
    renderMessages();
  }
  paintAvatars();
  if (toast && !view.panelVisible) showToast(msg);
  saveMem();
}

export const msSinceLastSay = () => Date.now() - view.lastSay;

function paintAvatars() {
  document.querySelectorAll('[data-chara-avatar]').forEach((el) => {
    if (!el.firstElementChild) el.innerHTML = avatarSvg();
    if (el.dataset.mood !== view.mood) el.dataset.mood = view.mood;
  });
  const label = $('[data-chara-mood]');
  if (label) label.textContent = MOOD_LABEL[view.mood] || '';
}

// ── mascote flutuante: fica na tela, dá para arrastar, e lembra onde foi deixada ──
const POS_KEY = 'greencode.chara.pos';
const readPos = () => {
  try { return JSON.parse(localStorage.getItem(POS_KEY)) || null; } catch { return null; }
};
const savePos = (p) => {
  try { localStorage.setItem(POS_KEY, JSON.stringify(p)); } catch { /* sem armazenamento: tudo bem */ }
};
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

export function initFloat(root) {
  floatBox = root;
  mount(root, html`
    <div class="float-bubble" role="status" aria-live="polite">
      <button class="float-close" type="button" aria-label="Fechar balão" data-float="close">${icon('x', 14)}</button>
      <p class="float-text"></p>
      <button class="float-reply" type="button" data-float="reply">Responder ${icon('chat', 14)}</button>
    </div>
    <button class="float-avatar" type="button" data-float="open" aria-label="Chara. Arraste para mover pela tela, ou use as setas do teclado. Enter abre a conversa.">
      <span class="float-sprite" data-chara-avatar></span>
      <span class="float-dot" aria-hidden="true"></span>
    </button>
  `);
  const avatar = $('.float-avatar', root);
  const bubble = $('.float-bubble', root);
  const MARGIN = 8;
  let cur = { x: 0, y: 0 };
  let frac = readPos() || { fx: 1, fy: 1 }; // posição relativa (1,1 = canto inferior direito)
  let drag = null;
  let suppressClick = false;

  const size = () => ({ w: root.offsetWidth || 100, h: root.offsetHeight || 112 });
  const bounds = () => {
    const { w, h } = size();
    return { maxX: Math.max(MARGIN, window.innerWidth - w - MARGIN), maxY: Math.max(MARGIN, window.innerHeight - h - MARGIN) };
  };

  // O balão acompanha a Chara: abre para cima (ou para baixo, se ela estiver no topo) e nunca sai da tela.
  function placeBubble() {
    const { w } = size();
    const bw = bubble.offsetWidth;
    const bh = bubble.offsetHeight;
    const absLeft = clamp(cur.x + (w - bw) / 2, MARGIN, window.innerWidth - MARGIN - bw);
    bubble.style.left = `${absLeft - cur.x}px`;
    const fitsAbove = cur.y - bh - 14 >= MARGIN;
    const fitsBelow = cur.y + size().h + bh + 14 <= window.innerHeight - MARGIN;
    root.classList.toggle('below', !fitsAbove && fitsBelow);
  }
  placeFloatBubble = placeBubble;

  function apply(x, y) {
    const b = bounds();
    cur = { x: clamp(x, MARGIN, b.maxX), y: clamp(y, MARGIN, b.maxY) };
    root.style.left = `${cur.x}px`;
    root.style.top = `${cur.y}px`;
    placeBubble();
  }
  const fromFrac = () => {
    const b = bounds();
    apply(MARGIN + clamp(frac.fx, 0, 1) * (b.maxX - MARGIN), MARGIN + clamp(frac.fy, 0, 1) * (b.maxY - MARGIN));
  };
  const remember = () => {
    const b = bounds();
    frac = {
      fx: b.maxX > MARGIN ? (cur.x - MARGIN) / (b.maxX - MARGIN) : 1,
      fy: b.maxY > MARGIN ? (cur.y - MARGIN) / (b.maxY - MARGIN) : 1,
    };
    savePos(frac);
  };

  avatar.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    avatar.setPointerCapture(e.pointerId);
    drag = { sx: e.clientX, sy: e.clientY, ox: cur.x, oy: cur.y, lastX: e.clientX, active: false };
  });
  avatar.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    if (!drag.active) {
      if (Math.hypot(dx, dy) < 6) return; // movimento pequeno = clique, não arraste
      drag.active = true;
      root.classList.add('dragging');
    }
    apply(drag.ox + dx, drag.oy + dy);
    avatar.style.setProperty('--tilt', `${clamp((e.clientX - drag.lastX) * 1.4, -14, 14)}deg`); // inclina na direção do movimento
    drag.lastX = e.clientX;
  });
  const endDrag = () => {
    if (!drag) return;
    const wasDragging = drag.active;
    drag = null;
    root.classList.remove('dragging');
    avatar.style.setProperty('--tilt', '0deg');
    if (wasDragging) {
      remember();
      suppressClick = true; // o "click" que o navegador dispara ao soltar não deve abrir a conversa
      setTimeout(() => (suppressClick = false), 80);
    }
  };
  avatar.addEventListener('pointerup', endDrag);
  avatar.addEventListener('pointercancel', endDrag);

  // Teclado: setas movem (Shift = passo maior). Enter/Espaço abrem a conversa.
  avatar.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 80 : 24;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    apply(cur.x + d[0], cur.y + d[1]);
    remember();
  });

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-float]');
    if (!t || suppressClick) return;
    if (t.dataset.float === 'close') return hideToast();
    hideToast();
    document.getElementById('chara')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => $('#chat-input')?.focus({ preventScroll: true }), 500);
  });

  window.addEventListener('resize', fromFrac);
  fromFrac();
  paintAvatars();
}

let placeFloatBubble = () => {};

function showToast(msg) {
  if (!floatBox) return;
  const bubble = $('.float-bubble', floatBox);
  $('.float-text', bubble).textContent = msg.text;
  placeFloatBubble();
  floatBox.classList.add('open');
  clearTimeout(toastTimer);
  const ms = Math.min(14000, 5000 + msg.text.length * 55);
  toastTimer = setTimeout(hideToast, ms);
}
function hideToast() {
  floatBox?.classList.remove('open');
}

// ── painel de conversa ─────────────────────────────────────────────────────
const QUICK = [
  { id: 'status', label: 'Como estou indo?' },
  { id: 'focus', label: 'Qual meu foco?' },
  { id: 'motivate', label: 'Me motiva' },
  { id: 'roast', label: 'Me provoca' },
];

export function initPanel(root) {
  panel = root;
  mount(root, html`
    <div class="section-head">
      <h2>FALE COM A CHARA</h2>
      <p>Ela acompanha tudo o que você registra. Pergunte, desabafe ou peça uma cobrança.</p>
    </div>
    <div class="chara-card">
      <aside class="chara-side">
        <div class="chara-portrait" data-chara-avatar></div>
        <h3 class="chara-name">${raw(heartSvg('pixel-heart'))} CHARA</h3>
        <p class="chara-mood">Humor: <span data-chara-mood></span></p>
        <button class="btn btn-ghost btn-sm" type="button" data-chat="profile">${icon('edit', 15)} Como me chamar</button>
      </aside>
      <div class="chara-chat">
        <div class="chat-log" id="chat-log" role="log" aria-live="polite" aria-label="Conversa com a Chara" tabindex="0"></div>
        <div class="chat-quick" role="group" aria-label="Perguntas rápidas">
          ${QUICK.map((q) => html`<button class="chip" type="button" data-chat="quick" data-id="${q.id}">${q.label}</button>`)}
        </div>
        <form class="chat-form" id="chat-form" autocomplete="off">
          <label class="sr-only" for="chat-input">Mensagem para a Chara</label>
          <input id="chat-input" name="msg" type="text" maxlength="300" placeholder="Escreva algo para a Chara..." />
          <button class="btn btn-lime" type="submit" aria-label="Enviar mensagem">${icon('send', 18)}</button>
        </form>
      </div>
    </div>
  `);

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-chat]');
    if (!t) return;
    if (t.dataset.chat === 'profile') return document.dispatchEvent(new CustomEvent('open-profile'));
    if (t.dataset.chat === 'quick') quick(t.dataset.id, t.textContent);
  });
  $('#chat-form', root).addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.target.elements.msg;
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    userSays(text);
    answer(() => brain.reply(text, buildCtx(), charaMem()));
  });

  new IntersectionObserver(([entry]) => {
    view.panelVisible = entry.isIntersecting && entry.intersectionRatio > 0.35;
    if (view.panelVisible) hideToast();
  }, { threshold: [0, 0.35, 0.6] }).observe(root);

  renderMessages();
  paintAvatars();
}

function userSays(text) {
  view.messages.push({ from: 'user', text });
  renderMessages();
}

function quick(id, label) {
  userSays(label);
  const ctx = () => buildCtx();
  const fn = {
    status: () => brain.status(ctx()),
    focus: () => brain.focus(ctx()),
    motivate: () => brain.motivate(ctx(), charaMem()),
    roast: () => brain.roast(ctx(), charaMem()),
  }[id];
  answer(fn);
}

// Mostra "digitando..." por um instante antes da resposta (mais natural, e respeita movimento reduzido).
function answer(make) {
  const log = $('#chat-log');
  const typing = document.createElement('div');
  typing.className = 'msg msg-chara typing';
  typing.innerHTML = '<span></span><span></span><span></span>';
  log?.appendChild(typing);
  scrollLog();
  setTimeout(() => {
    typing.remove();
    say(make(), { toast: false });
  }, reducedMotion() ? 0 : 650);
}

function renderMessages() {
  const log = $('#chat-log');
  if (!log) return;
  mount(log, html`${view.messages.map((m) => html`
    <div class="msg msg-${m.from}">
      ${m.from === 'chara' ? html`<span class="msg-name">Chara</span>` : ''}
      <p>${m.text}</p>
    </div>`)}`);
  scrollLog();
}
function scrollLog() {
  const log = $('#chat-log');
  if (log) log.scrollTop = log.scrollHeight;
}

// Usado pela saudação do topo para mostrar o mesmo texto na conversa.
export function seedLog(msg) {
  if (!view.messages.length) {
    view.messages.push({ from: 'chara', text: msg.text, mood: msg.mood });
    renderMessages();
  }
}

export const currentMood = () => view.mood;
export { hasProfile, profile, esc };
