const months = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];

const numbersToNineteen = ['zero', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf',
  'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix sept', 'dix huit', 'dix neuf'];
const decades = ['vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
const spokenDate = new RegExp(`^(.+?)\\s+(${months.join('|')})\\s+(.+)$`);

function smallFrenchNumber(text: string) {
  const words = text.replace(/[-‑–]/g, ' ').replace(/\s+/g, ' ');
  const simple = numbersToNineteen.indexOf(words);
  if (simple >= 0) return simple;
  const base = [...decades, 'quatre vingt'].find(prefix => words === prefix || words.startsWith(prefix + ' '));
  if (!base) return undefined;
  const remainder = words.slice(base.length).trim().replace(/^et /, '');
  const offset = remainder ? numbersToNineteen.indexOf(remainder) : 0;
  const value = base === 'quatre vingt' ? 80 : (decades.indexOf(base) + 2) * 10;
  return offset >= 0 && (offset < 10 || value >= 60) ? value + offset : undefined;
}

function spokenYear(text: string) {
  if (/^\d{4}$/.test(text)) return Number(text);
  const parts = /^(deux mille|mille neuf cents?)(?: (.+))?$/.exec(text.replace(/[-‑–]/g, ' ').replace(/\s+/g, ' '));
  if (!parts) return undefined;
  const suffix = parts[2] ? smallFrenchNumber(parts[2]) : 0;
  return suffix === undefined ? undefined : (parts[1] === 'deux mille' ? 2000 : 1900) + suffix;
}

export function parseSchoolDate(value?: string) {
  if (typeof value !== 'string') return undefined;
  const text = value.trim().toLocaleLowerCase('fr').normalize('NFD')
    .replace(/\p{Diacritic}/gu, '').replace(/^le\s+/, '').replace(/[.!]$/, '').trim();
  if (!text) return undefined;

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const numeric = /^(\d{1,2})\s*([/.-])\s*(\d{1,2})\s*\2\s*(\d{4})$/.exec(text);
  const spoken = spokenDate.exec(text);
  const year = iso ? Number(iso[1]) : numeric ? Number(numeric[4]) : spoken ? spokenYear(spoken[3]) : undefined;
  const month = iso ? Number(iso[2]) : numeric ? Number(numeric[3]) : months.indexOf(spoken?.[2] ?? '') + 1;
  const dayText = iso?.[3] ?? numeric?.[1] ?? spoken?.[1] ?? '';
  const day = /^\d{1,2}$/.test(dayText) ? Number(dayText)
    : dayText === 'premier' || dayText === '1er' ? 1 : smallFrenchNumber(dayText);
  if (!year || !month || !day) return undefined;

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return undefined;
  return { year, month, day };
}

export function normalizeSchoolDate(value?: string) {
  const date = parseSchoolDate(value);
  if (!date) return undefined;
  const { day, month, year } = date;
  return [String(day).padStart(2, '0'), String(month).padStart(2, '0'), String(year).padStart(4, '0')].join('/');
}

export function displaySchoolDate(value?: string) {
  return typeof value === 'string' ? normalizeSchoolDate(value) ?? value : '';
}
