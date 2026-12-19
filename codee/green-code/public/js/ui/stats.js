// NOSSOS NÚMEROS: indicadores e gráficos em tons de verde (SVG feito à mão, com dica ao passar o mouse).
import { addDays, formatHours, formatMinutes, formatShort, WEEKDAYS_SHORT, weekdayIndex } from '../lib/dates.js';
import { computeStats, computeXp, heatmapWeeks, intensity, languageLabel, lastNDays, levelInfo } from '../lib/stats.js';
import { state } from '../store.js';
import { html, mount, raw } from './dom.js';
import { icon } from './icons.js';

let root;
export const initStats = (el) => (root = el);

export function renderStats() {
  const { logs, projects, today } = state;
  const s = computeStats({ logs, projects, today });
  const xp = levelInfo(computeXp({ logs, projects }));
  const hasData = logs.some((l) => l.studied === 1);

  mount(root, html`
    <div class="section-head">
      <h2>NOSSOS NÚMEROS</h2>
      <p>Tudo calculado a partir dos seus registros. Sem enfeite.</p>
    </div>

    <div class="stat-grid">
      ${tile('calendar', 'Dias estudados', s.totalDays, s.totalDays === 1 ? 'dia' : 'dias')}
      ${tile('flame', 'Sequência atual', s.currentStreak, s.currentStreak === 1 ? 'dia' : 'dias', s.currentStreak > 0)}
      ${tile('trophy', 'Maior sequência', s.longestStreak, s.longestStreak === 1 ? 'dia' : 'dias')}
      ${tile('clock', 'Horas de código', formatHours(s.totalMinutes), 'h')}
      ${tile('folder', 'Projetos concluídos', s.completedProjects, `de ${projects.length}`)}
      ${tile('target', 'Consistência', s.consistency === null ? '—' : s.consistency, s.consistency === null ? '' : '%')}
      ${tile('code', 'Mais estudada', s.topLanguage ? languageLabel(s.topLanguage.key) : '—', s.topLanguage ? formatMinutes(s.topLanguage.minutes) : '', false, true)}
      ${tile('spark', `LV ${xp.level}`, xp.xp, 'XP total')}
    </div>

    ${!hasData ? html`<p class="empty-note">${icon('chart', 18)} Os gráficos aparecem assim que você registrar o primeiro dia de estudo.</p>` : html`
      <div class="chart-grid">
        <figure class="chart-card chart-wide">
          <figcaption>Minutos por dia, últimos 14 dias</figcaption>
          ${barChart(lastNDays(logs, today, 14))}
        </figure>
        <figure class="chart-card">
          <figcaption>Tempo por linguagem</figcaption>
          ${languageChart(s.byLanguage)}
        </figure>
        <figure class="chart-card">
          <figcaption>Constância nas últimas 16 semanas</figcaption>
          <div class="scroll-x">${heatmap(heatmapWeeks(logs, today, 16))}</div>
        </figure>
      </div>`}
  `);
}

function tile(ic, label, value, unit, hot = false, small = false) {
  return html`
    <div class="stat ${hot ? 'hot' : ''} ${small ? 'stat-text' : ''}">
      <span class="stat-icon">${icon(ic, 18)}</span>
      <p class="stat-label">${label}</p>
      <p class="stat-value">${value}<small>${unit ? ' ' + unit : ''}</small></p>
    </div>`;
}

// ── gráfico de barras (um tom só: o comprimento já mostra a quantidade) ────
function barChart(days) {
  const W = 640, H = 200, padL = 34, padB = 26, padT = 12, padR = 8;
  const max = Math.max(60, ...days.map((d) => d.minutes));
  const top = niceCeil(max);
  const innerW = W - padL - padR, innerH = H - padT - padB;
  const slot = innerW / days.length;
  const bw = Math.min(26, slot * 0.58);
  const y = (v) => padT + innerH - (v / top) * innerH;
  const ticks = [0, top / 2, top];

  const bars = days.map((d, i) => {
    const x = padL + slot * i + (slot - bw) / 2;
    const h = (d.minutes / top) * innerH;
    const tip = `${formatShort(d.date)} · ${d.minutes ? `${formatMinutes(d.minutes)} de ${languageLabel(d.language)}` : 'sem estudo'}`;
    const label = i % 2 === (days.length - 1) % 2 ? `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" class="ax">${formatShort(d.date).slice(0, 5)}</text>` : '';
    return `
      <g>
        <rect class="hit" x="${padL + slot * i}" y="${padT}" width="${slot}" height="${innerH + padB - 4}" fill="transparent" data-tip="${tip}" tabindex="0"/>
        ${d.minutes ? `<rect class="bar-mark" x="${x}" y="${y(d.minutes)}" width="${bw}" height="${h}" rx="4"/><rect x="${x}" y="${y(d.minutes) + Math.min(4, h)}" width="${bw}" height="${Math.max(0, h - Math.min(4, h))}" class="bar-mark"/>` : `<rect x="${x}" y="${padT + innerH - 2}" width="${bw}" height="2" class="bar-zero"/>`}
        ${label}
      </g>`;
  }).join('');

  const grid = ticks.map((t) => `
    <line x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}" class="grid"/>
    <text x="${padL - 6}" y="${y(t) + 4}" text-anchor="end" class="ax">${Math.round(t)}</text>`).join('');

  return raw(`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Minutos estudados por dia nos últimos 14 dias">${grid}${bars}</svg>`);
}

function niceCeil(v) {
  const steps = [60, 120, 180, 240, 360, 480, 720, 960, 1440];
  return steps.find((s) => s >= v) || Math.ceil(v / 60) * 60;
}

// ── barras horizontais por linguagem (rótulo direto: a cor não carrega identidade) ──
function languageChart(by) {
  const rows = Object.entries(by).sort((a, b) => b[1].minutes - a[1].minutes);
  if (!rows.length) return raw('<p class="muted">Sem dados ainda.</p>');
  const max = rows[0][1].minutes;
  const total = rows.reduce((s, [, v]) => s + v.minutes, 0);
  return html`
    <ul class="hbars">
      ${rows.map(([k, v]) => html`
        <li data-tip="${languageLabel(k)} · ${formatMinutes(v.minutes)} em ${v.days} ${v.days === 1 ? 'dia' : 'dias'} (${Math.round((v.minutes / total) * 100)}%)" tabindex="0">
          <span class="hb-label">${languageLabel(k)}</span>
          <span class="hb-track"><i style="width:${Math.max(4, (v.minutes / max) * 100)}%"></i></span>
          <span class="hb-val">${formatMinutes(v.minutes)}</span>
        </li>`)}
    </ul>`;
}

// ── mapa de calor: 12 semanas × 7 dias, 5 tons de verde ────────────────────
function heatmap(weeks) {
  const cell = 24, gap = 6, left = 34, top = 4;
  const W = left + weeks.length * (cell + gap), H = top + 7 * (cell + gap);
  const cells = weeks.map((col, w) => col.map((d, r) => {
    if (d.future) return `<rect x="${left + w * (cell + gap)}" y="${top + r * (cell + gap)}" width="${cell}" height="${cell}" rx="4" class="hm-future"/>`;
    const tone = intensity(d.minutes);
    const tip = `${formatShort(d.date)} (${WEEKDAYS_SHORT[weekdayIndex(d.date)]}) · ${d.minutes ? formatMinutes(d.minutes) : 'sem estudo'}`;
    return `<rect x="${left + w * (cell + gap)}" y="${top + r * (cell + gap)}" width="${cell}" height="${cell}" rx="4" class="hm hm-${tone}" data-tip="${tip}" tabindex="0"/>`;
  }).join('')).join('');
  const labels = [0, 2, 4].map((r) => `<text x="0" y="${top + r * (cell + gap) + 12}" class="ax">${WEEKDAYS_SHORT[r]}</text>`).join('');
  return raw(`<svg class="chart heat" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de calor das últimas 16 semanas">${labels}${cells}</svg>`);
}
