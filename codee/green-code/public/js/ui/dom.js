// Pequenos utilitários de interface: template seguro (escapa HTML), atalhos de DOM e avisos.
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const raw = (s) => ({ __raw: String(s) });

const toStr = (v) => {
  if (v === null || v === undefined || v === false) return '';
  if (Array.isArray(v)) return v.map(toStr).join('');
  if (typeof v === 'object' && v.__raw !== undefined) return v.__raw;
  return esc(v);
};

// html`<p>${valorDoUsuario}</p>` — tudo que vem de fora é escapado automaticamente.
export function html(strings, ...vals) {
  let out = strings[0];
  vals.forEach((v, i) => {
    out += toStr(v) + strings[i + 1];
  });
  return raw(out);
}

export const mount = (el, tpl) => {
  el.innerHTML = tpl.__raw;
};

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const debounce = (fn, ms) => {
  let t;
  const wrapped = (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
  wrapped.cancel = () => clearTimeout(t);
  return wrapped;
};

// Delegação de eventos: um listener no contêiner, vários data-action="nome" dentro dele.
export function onAction(root, type, handlers) {
  root.addEventListener(type, (e) => {
    const target = e.target.closest('[data-action]');
    if (!target || !root.contains(target)) return;
    const fn = handlers[target.dataset.action];
    if (fn) fn(target, e);
  });
}

// ── Avisos do sistema (salvo, erro...) — diferentes dos balões da Chara ─────
let toastTimer;
export function notify(message, kind = 'ok') {
  const box = document.getElementById('system-toast');
  if (!box) return;
  box.textContent = message;
  box.dataset.kind = kind;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), kind === 'error' ? 6000 : 2200);
}

// ── Tooltip dos gráficos (um só para a página inteira) ──────────────────────
export function initTooltip() {
  const tip = document.createElement('div');
  tip.id = 'chart-tip';
  tip.setAttribute('role', 'tooltip');
  document.body.appendChild(tip);
  const show = (target, x, y) => {
    tip.textContent = target.dataset.tip;
    tip.classList.add('show');
    const r = tip.getBoundingClientRect();
    const left = Math.min(Math.max(8, x - r.width / 2), window.innerWidth - r.width - 8);
    tip.style.left = `${left}px`;
    tip.style.top = `${Math.max(8, y - r.height - 12)}px`;
  };
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-tip]');
    if (t) {
      const b = t.getBoundingClientRect();
      show(t, b.left + b.width / 2, b.top);
    }
  });
  document.addEventListener('pointerout', (e) => {
    if (e.target.closest('[data-tip]')) tip.classList.remove('show');
  });
  document.addEventListener('focusin', (e) => {
    const t = e.target.closest('[data-tip]');
    if (t) {
      const b = t.getBoundingClientRect();
      show(t, b.left + b.width / 2, b.top);
    }
  });
  document.addEventListener('focusout', () => tip.classList.remove('show'));
  window.addEventListener('scroll', () => tip.classList.remove('show'), { passive: true });
}
