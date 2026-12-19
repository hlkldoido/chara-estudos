// Ícones minimalistas (traço fino, herdam a cor do texto).
import { raw } from './dom.js';

const P = {
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 01-8 0V4zM8 6H5v1a3 3 0 003 3M16 6h3v1a3 3 0 01-3 3M12 13v4M9 20h6"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
  folder: '<path d="M4 7a2 2 0 012-2h4l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H6a2 2 0 01-2-2V7z"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>',
  github: '<path d="M9 19c-4 1.2-4-2-6-2.5m12 4.5v-3.2c0-1 .1-1.4-.5-2 2.800-.3 5.500-1.400 5.500-6a4.700 4.700 0 00-1.300-3.300 4.400 4.400 0 00-.1-3.300s-1-.3-3.400 1.300a11.800 11.800 0 00-6.200 0C6.600 3.900 5.600 4.200 5.600 4.200a4.400 4.400 0 00-.1 3.300A4.700 4.700 0 004.200 10.800c0 4.600 2.700 5.700 5.500 6-.6.600-.6 1.200-.5 2V21"/>',
  chat: '<path d="M5 6h14a1 1 0 011 1v8a1 1 0 01-1 1h-7l-4 3.500V16H5a1 1 0 01-1-1V7a1 1 0 011-1z"/>',
  send: '<path d="M4 12l16-8-6 16-3-7-7-1z"/>',
  chart: '<path d="M5 19V9M12 19V5M19 19v-7"/>',
  moon: '<path d="M19 14.500A7.500 7.500 0 019.500 5a7.500 7.500 0 1010 9.500z"/>',
  dot: '<circle cx="12" cy="12" r="3" fill="currentColor"/>',
};

export function icon(name, size = 18, cls = '') {
  return raw(
    `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`,
  );
}

// Ícones das linguagens (selos simples, sem usar logotipos de marcas).
export function langIcon(key, size = 34) {
  const body = {
    javascript: '<text x="16" y="21" text-anchor="middle" font-family="Pixelify Sans, monospace" font-size="13" font-weight="700" fill="currentColor">JS</text>',
    python: '<text x="16" y="21" text-anchor="middle" font-family="Pixelify Sans, monospace" font-size="13" font-weight="700" fill="currentColor">Py</text>',
    html: '<path d="M11 11l-5 5 5 5M21 11l5 5-5 5M18 9l-4 14" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>',
    css: '<path d="M12 8c-3 0-3 2-3 4s0 3-3 4c3 1 3 2 3 4s0 4 3 4M20 8c3 0 3 2 3 4s0 3 3 4c-3 1-3 2-3 4s0 4-3 4" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>',
    outro: '<text x="16" y="21" text-anchor="middle" font-family="Pixelify Sans, monospace" font-size="14" font-weight="700" fill="currentColor">?</text>',
  }[key] || '';
  return raw(`<svg class="lang-icon" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`);
}
