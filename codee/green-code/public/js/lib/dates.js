// Datas como texto "AAAA-MM-DD" (a "chave" do dia). Evita os problemas de fuso horário do objeto Date:
// todas as contas são feitas ao meio-dia local, então horário de verão nunca vira o dia.
export const WEEKDAYS_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const WEEKDAYS_LONG = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];
export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

const pad = (n) => String(n).padStart(2, '0');

export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export const todayKey = (now = new Date()) => toKey(now);

export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

// a - b, em dias inteiros.
export const diffDays = (a, b) => Math.round((fromKey(a) - fromKey(b)) / 86_400_000);

// 0 = segunda … 6 = domingo
export const weekdayIndex = (key) => (fromKey(key).getDay() + 6) % 7;

export const weekStart = (key) => addDays(key, -weekdayIndex(key));
export const weekDays = (key) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(key), i));

export const daysInMonth = (year, month) => new Date(year, month, 0).getDate(); // month: 1–12
export const monthStartKey = (year, month) => `${year}-${pad(month)}-01`;
export const monthEndKey = (year, month) => `${year}-${pad(month)}-${pad(daysInMonth(year, month))}`;
export const monthOf = (key) => ({ year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) });

export function shiftMonth({ year, month }, delta) {
  const idx = year * 12 + (month - 1) + delta;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

// Semanas (segunda → domingo) do mês; células fora do mês são null.
export function monthGrid(year, month) {
  const total = daysInMonth(year, month);
  const lead = weekdayIndex(monthStartKey(year, month));
  const cells = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export const dayNumber = (key) => Number(key.slice(8, 10));

export function formatLong(key) {
  const d = fromKey(key);
  return `${WEEKDAYS_LONG[weekdayIndex(key)]}, ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}`;
}

export function formatShort(key) {
  const d = fromKey(key);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

export function formatMinutes(min) {
  min = Math.round(min || 0);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r ? `${h}h${pad(r)}` : `${h}h`;
}

export const formatHours = (min) => {
  const h = (min || 0) / 60;
  return (Math.round(h * 10) / 10).toLocaleString('pt-BR');
};
