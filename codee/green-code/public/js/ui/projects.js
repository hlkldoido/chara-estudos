// MEUS PROJETOS: cadastro, edição e avaliação por IA (o servidor fala com a API; a chave nunca chega aqui).
import { deleteProject, evaluateProject, saveProject } from '../actions.js';
import { CRITERIA_LABELS } from '../lib/criteria.js';
import { state } from '../store.js';
import { $, html, mount, notify } from './dom.js';
import { icon } from './icons.js';

export const STATUS = {
  ideia: 'Ideia',
  em_andamento: 'Em andamento',
  pausado: 'Pausado',
  concluido: 'Concluído',
};
const LANGS = ['JavaScript', 'Python', 'HTML', 'CSS', 'HTML + CSS + JS', 'Outra'];

let root;
let editingId = null; // projeto em edição (null = formulário de novo projeto)
let formOpen = false;
let draft = null; // preserva o que foi digitado quando a lista é redesenhada
const evaluating = new Set();
const expanded = new Set(); // avaliações abertas
const evalErrors = new Map(); // id → { message, noKey }

export function initProjects(el) {
  root = el;
  root.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);
  root.addEventListener('input', (e) => {
    const f = e.target.closest('#project-form');
    if (f) draft = Object.fromEntries(new FormData(f));
  });
}

async function onClick(e) {
  const t = e.target.closest('[data-proj]');
  if (!t) return;
  const id = Number(t.closest('[data-id]')?.dataset.id);
  switch (t.dataset.proj) {
    case 'new':
      editingId = null; draft = null; formOpen = true; renderProjects();
      $('#pj-name', root)?.focus();
      break;
    case 'cancel':
      formOpen = false; editingId = null; draft = null; renderProjects();
      break;
    case 'edit':
      editingId = id; draft = null; formOpen = true; renderProjects();
      $('#project-form', root)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      break;
    case 'delete':
      if (confirm('Excluir este projeto e a avaliação dele? Isso não pode ser desfeito.')) {
        expanded.delete(id);
        await deleteProject(id);
      }
      break;
    case 'toggle':
      expanded.has(id) ? expanded.delete(id) : expanded.add(id);
      renderProjects();
      break;
    case 'evaluate':
      await runEvaluation(id);
      break;
  }
}

async function runEvaluation(id) {
  const p = state.projects.find((x) => x.id === id);
  if (!p) return;
  if (!p.code.trim() && !p.description.trim()) {
    evalErrors.set(id, { message: 'Adicione uma descrição ou cole o código para a IA ter o que avaliar. Edite o projeto e tente de novo.' });
    return renderProjects();
  }
  evaluating.add(id);
  evalErrors.delete(id);
  renderProjects();
  const res = await evaluateProject(id);
  evaluating.delete(id);
  if (res.ok) expanded.add(id);
  else evalErrors.set(id, { message: res.message, noKey: res.noKey });
  renderProjects();
}

async function onSubmit(e) {
  const form = e.target.closest('#project-form');
  if (!form) return;
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  if (!data.name.trim()) {
    $('#pj-name', root).focus();
    return notify('Dê um nome ao projeto.', 'error');
  }
  const project = await saveProject(
    { name: data.name, description: data.description, language: data.language, github_url: data.github_url, code: data.code, status: data.status },
    editingId,
  );
  if (project) {
    formOpen = false; editingId = null; draft = null;
    renderProjects();
  }
}

export function renderProjects() {
  // Não redesenha o formulário enquanto a pessoa está digitando nele.
  if (formOpen && root.contains(document.activeElement) && document.activeElement.closest('#project-form') && root.firstChild) {
    const list = $('.project-list', root);
    if (list) {
      mount(list, projectCards());
      const banner = $('.ai-banner', root);
      if (banner) banner.hidden = state.aiConfigured;
      return;
    }
  }
  const editing = editingId ? state.projects.find((p) => p.id === editingId) : null;
  const v = draft || (editing ? { name: editing.name, description: editing.description, language: editing.language, github_url: editing.github_url, code: editing.code, status: editing.status } : { name: '', description: '', language: 'JavaScript', github_url: '', code: '', status: 'em_andamento' });

  mount(root, html`
    <div class="section-head with-actions">
      <div>
        <h2>MEUS PROJETOS</h2>
        <p>Cadastre o que você constrói e peça uma avaliação honesta da IA.</p>
      </div>
      ${formOpen ? '' : html`<button class="btn btn-lime" type="button" data-proj="new">${icon('plus', 16)} Novo projeto</button>`}
    </div>

    <div class="ai-banner" ${state.aiConfigured ? 'hidden' : ''}>
      ${icon('code', 18)}
      <p><strong>A IA ainda não está configurada.</strong> Copie <code>.env.example</code> para <code>.env</code>, cole sua chave em <code>ANTHROPIC_API_KEY</code> e reinicie o servidor. A chave fica só no servidor e nunca vai para o navegador.</p>
    </div>

    ${formOpen ? html`
      <form class="project-form" id="project-form" novalidate>
        <h3>${editing ? 'Editar projeto' : 'Novo projeto'}</h3>
        <div class="form-grid">
          <div class="field">
            <label for="pj-name">Nome do projeto</label>
            <input id="pj-name" name="name" required maxlength="120" value="${v.name}" placeholder="Ex.: Lista de tarefas">
          </div>
          <div class="field">
            <label for="pj-lang">Linguagem utilizada</label>
            <input id="pj-lang" name="language" list="pj-langs" maxlength="40" value="${v.language}" placeholder="JavaScript">
            <datalist id="pj-langs">${LANGS.map((l) => html`<option value="${l}">`)}</datalist>
          </div>
          <div class="field">
            <label for="pj-status">Status</label>
            <select id="pj-status" name="status">
              ${Object.entries(STATUS).map(([k, label]) => html`<option value="${k}" ${v.status === k ? 'selected' : ''}>${label}</option>`)}
            </select>
          </div>
          <div class="field">
            <label for="pj-gh">Link do GitHub</label>
            <input id="pj-gh" name="github_url" type="url" maxlength="300" value="${v.github_url}" placeholder="https://github.com/voce/projeto">
          </div>
          <div class="field span-2">
            <label for="pj-desc">Como funciona</label>
            <textarea id="pj-desc" name="description" rows="3" maxlength="5000" placeholder="O que o projeto faz e como você o organizou.">${v.description}</textarea>
          </div>
          <div class="field span-2">
            <label for="pj-code">Código para análise</label>
            <textarea id="pj-code" name="code" class="code-input" rows="9" spellcheck="false" placeholder="Cole aqui os arquivos principais. Quanto mais código, melhor a avaliação.">${v.code}</textarea>
            <p class="hint">O GitHub é só uma referência: a IA avalia o que estiver colado aqui e na descrição.</p>
          </div>
        </div>
        <div class="form-actions">
          <button class="btn btn-ghost" type="button" data-proj="cancel">Cancelar</button>
          <button class="btn btn-lime" type="submit">${editing ? 'Salvar alterações' : 'Adicionar projeto'}</button>
        </div>
      </form>` : ''}

    <div class="project-list">${projectCards()}</div>
  `);
}

function projectCards() {
  if (!state.projects.length) {
    return html`<div class="empty-card">${icon('folder', 26)}<p>Nenhum projeto ainda. Adicione o primeiro e eu... quer dizer, a IA, avalia.</p></div>`;
  }
  return state.projects.map((p) => {
    const busy = evaluating.has(p.id);
    const err = evalErrors.get(p.id);
    const ev = p.evaluation;
    const open = expanded.has(p.id) && ev;
    return html`
      <article class="project-card" data-id="${p.id}">
        <header class="project-head">
          <div>
            <h3>${p.name}</h3>
            <p class="project-meta">
              <span class="pill pill-${p.status}">${STATUS[p.status]}</span>
              ${p.language ? html`<span class="pill pill-lang">${p.language}</span>` : ''}
              ${p.github_url ? html`<a class="gh-link" href="${p.github_url}" target="_blank" rel="noopener noreferrer">${icon('github', 15)} GitHub</a>` : ''}
            </p>
          </div>
          <div class="project-tools">
            <button class="icon-btn" type="button" data-proj="edit" aria-label="Editar ${p.name}">${icon('edit', 17)}</button>
            <button class="icon-btn danger" type="button" data-proj="delete" aria-label="Excluir ${p.name}">${icon('trash', 17)}</button>
          </div>
        </header>
        ${p.description ? html`<p class="project-desc">${p.description}</p>` : ''}
        <div class="project-actions">
          <button class="btn btn-lime" type="button" data-proj="evaluate" ${busy ? 'disabled' : ''}>
            ${busy ? html`<span class="spinner" aria-hidden="true"></span> Avaliando...` : html`${icon('spark', 16)} AVALIAR MEU PROJETO`}
          </button>
          ${ev ? html`<button class="btn btn-ghost" type="button" data-proj="toggle" aria-expanded="${open ? 'true' : 'false'}">${open ? 'Ocultar avaliação' : `Ver avaliação (${fmt(ev.nota_geral)}/10)`}</button>` : ''}
        </div>
        ${err ? html`<p class="eval-error" role="alert">${icon('x', 16)} ${err.message}</p>` : ''}
        ${open ? evaluationView(p) : ''}
      </article>`;
  });
}

const fmt = (n) => (n === null || n === undefined ? '—' : String(n).replace('.', ','));

function evaluationView(p) {
  const ev = p.evaluation;
  const date = p.evaluated_at ? new Date(p.evaluated_at.replace(' ', 'T') + 'Z').toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
  return html`
    <section class="evaluation" aria-label="Avaliação de ${p.name}">
      <div class="eval-top">
        <div class="score-ring" style="--p:${(ev.nota_geral || 0) * 10}" role="img" aria-label="Nota geral ${fmt(ev.nota_geral)} de 10">
          <span>${fmt(ev.nota_geral)}</span><small>/10</small>
        </div>
        <div>
          <p class="eval-summary">${ev.resumo}</p>
          <p class="eval-by">Avaliado por IA (${p.eval_model || 'modelo'}) em ${date}</p>
        </div>
      </div>

      <ul class="criteria">
        ${Object.entries(CRITERIA_LABELS).map(([k, label]) => {
          const c = ev.criterios?.[k];
          if (!c) return '';
          return html`
            <li>
              <div class="crit-head"><span>${label}</span><strong>${fmt(c.nota)}</strong></div>
              <div class="crit-bar"><i style="width:${(c.nota || 0) * 10}%"></i></div>
              ${c.comentario ? html`<p>${c.comentario}</p>` : ''}
            </li>`;
        })}
      </ul>

      <div class="eval-cols">
        ${list('Pontos positivos', ev.pontos_positivos, 'good')}
        ${list('Pontos negativos', ev.pontos_negativos, 'bad')}
      </div>
      ${ev.erros_encontrados?.length ? list('Possíveis erros encontrados', ev.erros_encontrados, 'bug') : ''}
      ${list('O que melhorar, em ordem', ev.sugestoes, 'todo', true)}
      ${ev.proximo_passo ? html`<p class="next-step">${icon('target', 18)} <span><strong>Próximo passo:</strong> ${ev.proximo_passo}</span></p>` : ''}
    </section>`;
}

function list(title, items, tone, ordered = false) {
  if (!items?.length) return '';
  const Tag = ordered ? 'ol' : 'ul';
  return html`
    <div class="eval-list eval-${tone}">
      <h4>${title}</h4>
      ${{ __raw: `<${Tag}>` }}${items.map((i) => html`<li>${i}</li>`)}${{ __raw: `</${Tag}>` }}
    </div>`;
}
