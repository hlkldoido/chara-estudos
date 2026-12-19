// Decide como cada dia aparece nos calendários (cor, rótulo e texto para leitor de tela).
import { formatLong } from '../lib/dates.js';
import { dayKind, firstLogDate, intensity, languageLabel } from '../lib/stats.js';
import { formatMinutes } from '../lib/dates.js';

export function kindFor(key, map, today, logs) {
  const base = dayKind(key, map, today);
  // Dias anteriores ao primeiro registro não contam como "faltas": o histórico começa quando você começa.
  const start = firstLogDate(logs);
  if (base.kind === 'unlogged' && (!start || key < start)) return { ...base, kind: 'before' };
  return base;
}

export function describe(key, { kind, log }) {
  const day = formatLong(key);
  switch (kind) {
    case 'studied':
    case 'today-studied':
      return `${day}: estudou ${languageLabel(log.language)} por ${formatMinutes(log.minutes)}`;
    case 'missed':
    case 'today-missed':
      return `${day}: não estudou`;
    case 'unlogged':
      return `${day}: sem registro, conta como dia sem estudo`;
    case 'today-pending':
      return `${day}: hoje, ainda sem registro`;
    case 'future':
      return `${day}: dia futuro`;
    default:
      return `${day}: antes do início dos registros`;
  }
}

export const toneOf = (log) => (log?.studied ? intensity(log.minutes) : 0);
