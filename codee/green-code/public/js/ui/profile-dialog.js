// Primeiro acesso (e "Como me chamar"): nome e tratamento, para a Chara falar do jeito certo.
import { saveProfile } from '../actions.js';
import { INTRO_FIRST_VISIT } from '../lib/chara.js';
import { hasProfile, profile } from '../store.js';
import { $, html, mount } from './dom.js';
import { avatarSvg } from './avatar.js';
import { say } from './chara-ui.js';

let dialog;

export function initProfileDialog(el) {
  dialog = el;
  document.addEventListener('open-profile', () => open(false));
}

export function maybeAskProfile() {
  if (!hasProfile()) open(true);
}

function open(first) {
  const p = profile();
  mount(dialog, html`
    <form class="dlg-form" id="profile-form" method="dialog">
      <header class="dlg-head profile-head">
        <div class="mini-portrait">${{ __raw: avatarSvg() }}</div>
        <div>
          <p class="dlg-kicker">${first ? 'Primeiro acesso' : 'Perfil'}</p>
          <h3>${first ? INTRO_FIRST_VISIT.text.split('Antes:')[0] : 'Como a Chara deve falar com você?'}</h3>
        </div>
      </header>
      <div class="field">
        <label for="pf-name">Seu nome ou apelido</label>
        <input id="pf-name" name="name" type="text" maxlength="30" required value="${p.name}" placeholder="Como devo te chamar?" autocomplete="nickname">
      </div>
      <fieldset class="seg seg-3" aria-label="Tratamento">
        ${[['m', 'Ele'], ['f', 'Ela'], ['n', 'Neutro']].map(([v, label]) => html`
          <input type="radio" name="gender" id="pf-${v}" value="${v}" ${p.gender === v ? 'checked' : ''}>
          <label for="pf-${v}">${label}</label>`)}
      </fieldset>
      <footer class="dlg-foot">
        <span class="spacer"></span>
        ${first ? '' : html`<button class="btn btn-ghost" type="button" data-close>Cancelar</button>`}
        <button class="btn btn-lime" type="submit">${first ? 'Começar' : 'Salvar'}</button>
      </footer>
    </form>
  `);
  const form = $('#profile-form', dialog);
  form.addEventListener('click', (e) => e.target.closest('[data-close]') && dialog.close());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = form.elements.name.value.trim();
    if (!name) return form.elements.name.focus();
    if (await saveProfile({ name, gender: form.elements.gender.value })) {
      dialog.close();
      say({ text: first ? `${name}. Hmph, até que é um bom nome. Registre seu primeiro dia ali na semana e eu começo a te cobrar. Ah, e se eu estiver atrapalhando, pode me arrastar pela tela.` : `Certo, ${name}. Anotado.`, mood: 'smug' });
    }
  });
  // Primeiro acesso: não deixa fechar com ESC sem escolher.
  dialog.oncancel = (e) => first && e.preventDefault();
  dialog.showModal();
  form.elements.name.focus();
}
