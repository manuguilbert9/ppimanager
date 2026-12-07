import type { Student } from '@/types';
import { parseSchoolDate } from './school-date';

const hidden = '…';
const email = /[\p{L}\p{M}\p{N}._%+'-]+@[\p{L}\p{M}\p{N}-]+(?:\.[\p{L}\p{M}\p{N}-]+)+/gu;
const frenchPhone = /(?<![\p{L}\p{N}])(?:(?:\+|00)33[\p{Zs}.\p{Pd}]*(?:\(0\)[\p{Zs}.\p{Pd}]*)?|0)[1-9](?:[\p{Zs}.\p{Pd}]*[0-9]{2}){4}(?![\p{L}\p{N}])/gu;
const honorific = /^(?:(?:m\.?|mmes?\.?|mlle\.?|monsieur|madame|dr\.?|docteur)\s+)+/iu;
const rolePrefix = /^(?:aesh|l['’]aesh|enseignante?|l['’]enseignante?|parent)\s+/iu;
const roleOnly = /^(?:aesh|enseignante?|parent|mère|père|madame|monsieur)$/iu;
const emptyField = /^(?:n\/?a|non (?:renseignée?|concernée?|précisée?)|inconnue?|aucune?)$/iu;

function knownValues(values: (string | undefined)[]) {
  return [...new Set(values.filter((value): value is string => typeof value === 'string').map(value => value.trim())
    .filter(value => value.length > 1 && value.length <= 300 && !emptyField.test(value)))].sort((a, b) => b.length - a.length);
}

function flexibleSpelling(value: string) {
  const letters = value.normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[\p{Zs}\t\p{Pd}]+/gu, ' ').replace(/[’ʼ]/gu, "'");
  return Array.from(letters, character => {
    if (character === ' ') return '[\\p{Zs}\\t\\p{Pd}]+';
    if (character === "'") return "(?:['’ʼ]|[\\p{Zs}\\t]+)";
    if (/\p{L}/u.test(character)) return character + '\\p{M}*';
    return character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('');
}

function matchKnown(values: string[], extraPatterns: string[] = []) {
  const alternatives = [...values.map(flexibleSpelling), ...extraPatterns];
  return alternatives.length ? new RegExp(
    '(?<![\\p{L}\\p{M}\\p{N}])(?:' + alternatives.join('|') + ')(?![\\p{L}\\p{M}\\p{N}])', 'giu') : undefined;
}

function birthDatePatterns(value?: string) {
  const parts = parseSchoolDate(value);
  if (!parts) return [];
  const { day, month, year } = parts;
  const monthName = new Intl.DateTimeFormat('fr', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 15)));
  const days = day === 1 ? ['1', '1er', 'premier'] : [String(day)];
  const separator = '[\\p{Zs}\\t]*[./-][\\p{Zs}\\t]*';
  return [
    ...days.map(number => flexibleSpelling(number + ' ' + monthName + ' ' + year)),
    ...(value ? [flexibleSpelling(value.trim())] : []),
    (day < 10 ? '0?' : '') + day + separator + (month < 10 ? '0?' : '') + month + separator + year,
    year + separator + String(month).padStart(2, '0') + separator + String(day).padStart(2, '0'),
  ];
}

/** Prépare le texte de la requête sur l'appareil à partir des identifiants déjà saisis. */
export function interviewTextMask(student: Student): (text: string) => string {
  const cells = student.ulis2018 ?? {};
  const family = student.familyContacts ?? [];
  const adults = knownValues([student.teacherName, ...family.map(contact => contact.name),
    cells.pere, cells.mere, cells.referentAse, cells.assistantSocial, cells.educateurAemo,
    cells.suivis_1_1, cells.suivis_2_1, cells.suivis_3_1, cells.suivis_4_1])
    .map(name => name.replace(rolePrefix, '')).filter(name => !roleOnly.test(name));
  // Les formes brèves d’un nom d’adulte peuvent également être des mots du vocabulaire scolaire.
  const shortAdultNames = knownValues(adults.flatMap(name => {
    const words = name.replace(honorific, '').split(/\s+/u);
    return [words[0], words.at(-1)].filter(word => word && word.length > 2);
  }));
  const birthDate = student.birthDate ?? cells.birthDate;
  const identifiers = knownValues([
    student.firstName, student.lastName, student.school, ...adults, ...adults.map(name => name.replace(honorific, '')),
    ...family.map(contact => contact.street), cells.adressePere, cells.adresseMere,
  ]);
  const exact = matchKnown(identifiers, birthDatePatterns(birthDate));
  const fragments = matchKnown(shortAdultNames);
  return text => {
    let result = text.normalize('NFD').replace(email, hidden).replace(frenchPhone, hidden);
    if (exact) result = result.replace(exact, hidden);
    if (fragments) result = result.replace(fragments, match => /^\p{Lu}/u.test(match) ? hidden : match);
    return result.normalize('NFC');
  };
}
