// A imagem da Chara. Para trocar de personagem/arte, basta substituir o arquivo public/assets/chara.png
// (PNG com fundo transparente, de preferência com a figura inteira e proporção parecida com 9:10).
export const CHARA_IMG = '/assets/chara.png';

// O humor não muda o desenho: ele muda o jeito de se mexer (veja [data-mood] em css/chara.css).
export function avatarSvg() {
  return `<img class="chara-face" src="${CHARA_IMG}" alt="Chara" draggable="false" decoding="async">`;
}

// Coração pixelado (referência sutil ao "SOUL" do jogo). Usado em ícones e separadores.
export function heartSvg(cls = 'pixel-heart') {
  const rows = ['.XX..XX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...'];
  let r = '';
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'X') r += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }));
  return `<svg class="${cls}" viewBox="0 0 8 7" shape-rendering="crispEdges" aria-hidden="true" fill="currentColor">${r}</svg>`;
}
