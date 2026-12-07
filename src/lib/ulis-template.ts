import type { Student } from '@/types';
import { bepPages } from './ulis-bep';
import { displaySchoolDate, normalizeSchoolDate } from './school-date';
import { diagnosticCells, diagnosticCriteria, diagnosticSections, isPriorityCriterion, isReadingPriority,
  priorityCriterionDomain, priorityCriterionLabel, type DiagnosticCriterionId, type PriorityCriterion } from './ppi-diagnostic-criteria';
import { perspectiveKinds, perspectiveQuestions } from './interview-perspectives';

type LegacyField = 'firstName' | 'lastName' | 'birthDate' | 'school';

export interface UlisCell {
  key: string;
  legacy?: LegacyField;
  options?: string[];
}
export interface UlisRow {
  label: string;
  cells: UlisCell[];
  criterion?: DiagnosticCriterionId;
}
export interface UlisTable {
  title: string;
  columns: string[];
  rows: UlisRow[];
  repeatable?: boolean;
  supplementary?: boolean;
}
export interface UlisPage {
  page: number;
  title: string;
  tables: UlisTable[];
}

export function readUlisCell(student: Student, cell: UlisCell): string {
  const value = cell.legacy ? student[cell.legacy] : student.ulis2018?.[cell.key];
  return isUlisDateKey(cell.key) ? displaySchoolDate(value) : value ?? '';
}

// Les positions de ces matrices font partie des clés persistées.
// Conserver les clés des cellules existantes lors des évolutions de la trame.
function grid(id: string, title: string, columns: string[], labels: string[]): UlisTable {
  return { title, columns, rows: labels.map((label, row) => ({
    label, cells: columns.slice(1).map((_, col) => ({ key: `${id}_${row + 1}_${col + 1}` })),
  })) };
}
function fields(title: string, entries: [string, string, LegacyField?][]): UlisTable {
  return { title, columns: ['Rubrique', 'Renseignement'], rows: entries.map(([label, key, legacy]) => ({
    label, cells: [{ key, legacy }],
  })) };
}
const identity = fields('Identité', [['Nom', 'lastName', 'lastName'], ['Prénom', 'firstName', 'firstName']]);
const diagnostic = ['Domaine', 'Réussites', 'Difficultés'];
const diagnosticTables: UlisTable[] = diagnosticSections.map(section => ({
  title: section.title, columns: ['Critère', 'Positionnement', 'Observations et aides'], supplementary: true,
  rows: section.ids.map(id => {
    const { position, observation } = diagnosticCells(id);
    return { label: diagnosticCriteria[id].label, cells: [position, observation], criterion: id };
  }),
}));
const projectColumns = ['Révision', 'BEP repéré(s)', 'Compétences à travailler',
  'Plan d’action au sein du dispositif : remédiations, adaptations (outils, supports, démarches)',
  'Plan d’action en classe de référence : remédiations, adaptations (outils, supports, démarches)',
  'Observations / Évaluations / Type de situation proposée', 'Bilan intermédiaire / régulation'];
const revisionDate = fields('Date de la révision', [['Définition du projet individualisé en date du', 'revision1_date']]);
const priorityRows = ['Projet · ligne 1', 'Projet · ligne 2', 'Projet · ligne 3'];
const revisionPlan = grid('revision1_plan', 'Définition du projet individualisé', projectColumns, priorityRows);
const revisionPerspectives: UlisTable = {
  ...grid('revision1_regards', 'Point de vue de l’élève et regards croisés',
    ['Priorité', ...perspectiveKinds.map(kind => perspectiveQuestions[kind].label)], priorityRows),
  supplementary: true,
};
const stageColumns = ['Compétence', 'Année 3 · stage 1', 'Année 3 · stage 2', 'Année 4 · stage 1', 'Année 4 · stage 2'];

function timetable(number: number): UlisTable[] {
  return [
    fields(`Emploi du temps ${number}`, [['Année', `edt${number}_annee`]]),
    grid(`edt${number}`, 'Emploi du temps pour l’année', ['Période', 'Horaires', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'],
      ['Matin', 'Matin', 'Récré', 'Matin', 'Repas', 'Après-midi', 'Après-midi', 'Récré', 'Après-midi']),
  ];
}
function professions(first: number): UlisTable[] {
  const columns = ['Rubrique', `Année ${first}`, `Année ${first + 1}`];
  return [grid(`parcours${first}`, 'Parcours professionnel', columns, ['Choix de l’élève', 'Compétences nécessaires', 'Diplôme',
    'Aptitudes physiques', 'Capacités', 'Offres et possibilités de formation']),
    grid(`appreciation${first}`, 'Appréciations et observations de l’enseignant', columns, ['Appréciations et observations'])];
}

export const ulisPages: UlisPage[] = [
  { page: 1, title: 'Projet individualisé ULIS', tables: [identity] },
  { page: 2, title: 'Projet individualisé ULIS · Renseignements', tables: [
    fields('Projet individualisé ULIS', [
      ['Nom', 'lastName', 'lastName'], ['Prénom', 'firstName', 'firstName'], ['Date de naissance', 'birthDate', 'birthDate'],
      ['Date d’entrée en ULIS', 'entreeUlis'], ['Date de sortie de l’ULIS', 'sortieUlis'], ['Date de rédaction', 'redaction'],
      ['Établissement de scolarisation', 'school', 'school'],
    ]),
    grid('notifications', 'Notifications', ['Notification', 'Du', 'Au'], ['ULIS', 'SESSAD']),
    fields('PAI', [['PAI (indiquer le motif)', 'pai']]),
    grid('cursus', 'Cursus scolaire avant l’entrée en ULIS', ['Cursus', 'Année 1', 'Année 2', 'Année 3', 'Année 4', 'Année 5', 'Année 6'],
      ['Années', 'Classes', 'PPRE', 'RASED', 'PAP', 'SRAN (stage de remise à niveau)']),
    fields('Famille et placement', [['Nom et prénom du père', 'pere'], ['Adresse', 'adressePere'], ['Nom et prénom de la mère', 'mere'],
      ['Adresse (si différente de celle du père)', 'adresseMere'], ['Situation parentale', 'situationParentale'],
      ['Autorité parentale partagée', 'autoriteParentale'], ['Si placement de l’enfant : nom et adresse de l’accueil', 'placement'],
      ['Référent(e) ASE', 'referentAse'], ['Assistant(e) social(e)', 'assistantSocial'], ['Éducateur(trice) AEMO', 'educateurAemo'],
      ['Sauvegarde ?', 'sauvegarde'], ['AGSS UDAF ?', 'agssUdaf'], ['Visites familiales : quand ? où ? avec qui ?', 'visitesFamiliales']]),
  ] },
  { page: 3, title: 'Suivis extérieurs et activités hors temps scolaire', tables: [
    fields('Transport', [['L’élève vient-il en taxi ?', 'taxi']]),
    grid('suivis', 'Suivis extérieurs pendant la scolarisation en ULIS', ['Suivi', 'Nom / prénom de l’intervenant', 'Date de la prise en charge', 'Heure de la prise en charge', 'Lieu d’intervention'],
      ['Orthophonie libérale', 'CMP / CMPP / CATTP', 'SESSD', 'Autre']),
    grid('attente', 'En attente de prise en charge', ['Prise en charge', 'SESSAD', 'IME', 'Autre (à préciser)'], ['En attente']),
    grid('extrascolaire', 'Activités hors temps scolaire', ['Activité', 'Lundi', 'Mardi', 'Jeudi', 'Vendredi'],
      ['Cantine', 'Étude', 'Périscolaire', 'APC', 'Accompagnement éducatif']),
  ] },
  { page: 4, title: 'Évaluations diagnostiques à l’entrée en ULIS', tables: [
    grid('langue', 'Maîtrise de la langue française', diagnostic, ['Langage oral', 'Lecture', 'Écriture']),
    grid('maths', 'Mathématiques', diagnostic, ['Nombres et calcul', 'Résolution de problèmes', 'Géométrie, grandeurs, mesures']),
    ...diagnosticTables,
  ] },
  { page: 5, title: 'Évaluations diagnostiques à l’entrée en ULIS (suite)', tables: [
    grid('monde', 'Explorer le monde', diagnostic, ['Espace', 'Temps']),
    grid('devenir', 'Devenir élève', diagnostic, ['Autonomie et initiative', 'Mémoire, attention, concentration', 'Posture face aux apprentissages']),
  ] },
  { page: 6, title: 'Analyse des difficultés repérées', tables: [
    grid('analyse', 'Analyse des difficultés repérées', ['Domaine', 'Points d’appui', 'Difficultés repérées', 'Hypothèses', 'Besoins éducatifs particuliers (BEP)'],
      ['Langage oral', 'Lecture', 'Écriture', 'Maths', 'Espace / Temps', 'Fonctions cognitives', 'Attitudes d’élèves']),
  ] },
  { page: 7, title: 'Définition du projet individualisé', tables: [revisionDate, revisionPlan, revisionPerspectives].map(t => ({...t, repeatable: true})) },
  { page: 8, title: 'Évolution annuelle du projet de l’élève (bilan)', tables: [
    fields('Bilan annuel', [['Date de rédaction', 'bilanDate'], ['Outils d’évaluation utilisés', 'outilsEvaluation']]),
    grid('bilan', 'Évolution annuelle', ['Rubrique', 'Analyse', 'Régulation'], ['Attitudes, comportements', 'Savoirs et compétences']),
    fields('Évolution et perspective du parcours de scolarisation', [['Perspectives à articuler avec la définition du projet individualisé', 'perspectivesScolarisation']]),
  ] },
  { page: 9, title: 'Emploi du temps', tables: [...timetable(1), ...timetable(2)] },
  { page: 10, title: 'Niveau collège · Construction du projet professionnel', tables: [] },
  { page: 11, title: 'Perspectives professionnelles : années 1 et 2', tables: professions(1) },
  { page: 12, title: 'Construction du parcours professionnel : années 3 et 4', tables: professions(3) },
  { page: 13, title: 'Développement des compétences professionnelles · S’informer', tables: [
    grid('informer', 'S’informer', stageColumns, ['Champs professionnels', 'Rechercher un lieu de stage.',
      'Rechercher des informations sur un champ professionnel au collège (classe, CDI, atelier…).',
      'Rechercher des informations dans l’entreprise ou l’établissement.', 'Décoder l’information orale.', 'Décoder l’information écrite.',
      'Décoder l’information graphique.', 'Décoder l’information audiovisuelle.', 'Organiser l’information : la trier, la classer selon un critère défini.',
      'Organiser l’information : la trier, la classer selon la nature de l’information.', 'Utiliser l’outil informatique pour effectuer une recherche d’information précise.']),
  ] },
  { page: 14, title: 'Développement des compétences professionnelles · Traiter, réaliser, s’adapter', tables: [
    grid('traiter', 'Traiter, réaliser, s’adapter', stageColumns, ['Champs professionnels',
      'Est ponctuel et assidu (retards et absences).', 'A une tenue vestimentaire correcte.', 'Est poli.', 'Respecte la hiérarchie.',
      'Respect du règlement intérieur.', 'Travaille en collaboration avec les collègues.', 'Travaille seul à partir des directives données.',
      'S’intègre au personnel.', 'Communique avec les employés, les responsables et les clients.', 'Est motivé.',
      'Respecter les règles d’hygiène et de sécurité.', 'Intérêt pour la vie de l’entreprise', 'Rechercher une information technique.',
      'Lire et comprendre un document technique.', 'Prendre des initiatives.', 'Comprendre et appliquer une consigne.',
      'Organiser, préparer le poste de travail (matériel, matière d’œuvre, denrées, produits…).', 'Organiser son travail.',
      'Être soigneux dans son travail.', 'Utiliser le vocabulaire de la spécialité.', 'Reproduire un geste professionnel.', 'Utiliser et entretenir le matériel.']),
  ] },
  { page: 15, title: 'Développement des compétences professionnelles · S’évaluer', tables: [
    grid('evaluer', 'S’évaluer', stageColumns, ['Champs professionnels', 'Adaptation dans l’exécution d’une tâche.',
      'Apprécier la qualité de son travail.', 'Commenter une démarche, une méthode.', 'Répondre de façon pertinente à un questionnement.',
      'Élaborer un compte-rendu écrit (livret de stage).', 'Élaborer une présentation orale de son stage.']),
    grid('avisstage', 'Observations personnelles de l’élève à propos de ses stages', stageColumns, ['Observations personnelles']),
  ] },
  { page: 16, title: 'Outil d’aide à l’identification des besoins éducatifs particuliers', tables: [] },
  ...bepPages,
];

const templateKeys = new Set(ulisPages.flatMap(page => page.tables.flatMap(table =>
  table.rows.flatMap(row => row.cells.map(cell => cell.key)))));

export const ulisDiagnosticRows = ulisPages.slice(3, 5).flatMap(page =>
  page.tables.filter(table => table.columns === diagnostic).flatMap(table => table.rows));

export function isUlisDiagnosticDomain(title: string) {
  return ulisDiagnosticRows.some(row => row.label === title);
}

export interface UlisPriorityAssignment {
  lineKey: string;
  domain: string;
  expectedDomain?: string;
  priorityCriterion?: PriorityCriterion;
}

export function ulisPriorityCriterion(student: Pick<Student, 'ulisPriorityCriteria' | 'ulisReadingPriorities'>, lineKey: string, domain?: string) {
  const active = student.ulisPriorityCriteria?.[lineKey];
  const previous = student.ulisReadingPriorities?.[lineKey];
  const criterion = isPriorityCriterion(active) ? active : isReadingPriority(previous) ? previous : undefined;
  return criterion && domain === priorityCriterionDomain(criterion) ? criterion : undefined;
}

export function ulisPriorityDomain(student: Pick<Student, 'ulisPriorityDomains' | 'ulisRevisionOrigins'>, lineKey: string) {
  const firstLine = /^(revision[1-9]\d*)_plan_1_1$/.exec(lineKey);
  const linked = student.ulisPriorityDomains?.[lineKey] ?? (firstLine ? student.ulisRevisionOrigins?.[firstLine[1]]?.domain : undefined);
  return linked && isUlisDiagnosticDomain(linked) ? linked : undefined;
}

export function isUlisCellKey(key: string): boolean {
  if (templateKeys.has(key)) return true;
  const match = /^revision([1-9]\d*)_(date|plan_[1-3]_[1-6]|regards_[1-3]_[12])$/.exec(key);
  return !!match && Number.isSafeInteger(Number(match[1]));
}

export function perspectiveCellsForPriority(lineKey: string): UlisCell[] {
  const prefix = lineKey.replace('_plan_', '_regards_').slice(0, -1);
  return perspectiveKinds.map((_, index) => ({ key: prefix + (index + 1) }));
}

export function priorityLineForPerspective(key: string) {
  const match = /^(revision[1-9]\d*)_regards_([1-3])_[12]$/.exec(key);
  return match && `${match[1]}_plan_${match[2]}_1`;
}

const singleDates = new Set(['birthDate', 'entreeUlis', 'sortieUlis', 'redaction', 'bilanDate']);

export function isUlisDateKey(key: string) {
  return singleDates.has(key) || /^notifications_[1-2]_[1-2]$/.test(key) || /^suivis_[1-4]_2$/.test(key)
    || (/^revision[1-9]\d*_date$/.test(key) && isUlisCellKey(key));
}

export const ulisDateHint = 'Indiquez le jour, le mois et l’année, par exemple 06/12/2026 ou 6 décembre 2026.';

export class InvalidUlisDate extends Error {
  constructor(readonly fieldKey: string) {
    super('Cette date est incomplète ou invalide. ' + ulisDateHint);
    this.name = 'InvalidUlisDate';
  }
}

export function prepareUlisChanges(changes: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(changes).map(([key, value]) => {
    if (!isUlisDateKey(key) || typeof value !== 'string') return [key, value];
    if (!value.trim()) return [key, ''];
    const date = normalizeSchoolDate(value);
    if (!date) throw new InvalidUlisDate(key);
    return [key, date];
  }));
}

export function isUlisLegacyKey(key: string): key is LegacyField {
  return key === 'lastName' || key === 'firstName' || key === 'birthDate' || key === 'school';
}

export function withUlisChanges(student: Student, changes: Record<string, string>, priority?: UlisPriorityAssignment): Student {
  const next = { ...student,
    ...(priority ? { ulisPriorityDomains: { ...student.ulisPriorityDomains, [priority.lineKey]: priority.domain } } : {}),
  };
  if (priority) {
    const key = priority.lineKey;
    const previousDomain = ulisPriorityDomain(student, key);
    if (priority.priorityCriterion || previousDomain !== priority.domain) {
      if (priority.priorityCriterion || student.ulisPriorityCriteria?.[key]) {
        next.ulisPriorityCriteria = { ...student.ulisPriorityCriteria };
        if (priority.priorityCriterion) next.ulisPriorityCriteria[key] = priority.priorityCriterion;
        else delete next.ulisPriorityCriteria[key];
      }
      if (student.ulisReadingPriorities?.[key]) {
        next.ulisReadingPriorities = { ...student.ulisReadingPriorities };
        delete next.ulisReadingPriorities[key];
      }
    }
  }
  for (const [key, value] of Object.entries(changes)) {
    if (isUlisLegacyKey(key)) next[key] = value;
    else {
      if (next.ulis2018 === student.ulis2018) next.ulis2018 = { ...student.ulis2018 };
      next.ulis2018![key] = value;
    }
  }
  return next;
}

export function revisionNumbers(student: Pick<Student, 'ulis2018'>): number[] {
  const numbers = new Set([1]);
  for (const key of Object.keys(student.ulis2018 ?? {})) {
    const match = /^revision([1-9]\d*)_/.exec(key);
    if (match && isUlisCellKey(key)) numbers.add(Number(match[1]));
  }
  return [...numbers].sort((a, b) => a - b);
}

export function revisionCount(student: Student): number {
  return revisionNumbers(student).length;
}

export function getUlisTables(page: UlisPage, student: Student, count?: number): UlisTable[] {
  if (page.page !== 7) return page.tables;
  const numbers = revisionNumbers(student);
  const used = new Set(numbers);
  let candidate = numbers[numbers.length - 1];
  while (count !== undefined && numbers.length < count) {
    candidate = candidate >= Number.MAX_SAFE_INTEGER ? 1 : candidate + 1;
    if (!used.has(candidate)) {
      used.add(candidate);
      numbers.push(candidate);
    }
  }
  return numbers.flatMap(number => page.tables.map(table => ({
    ...table, title: `Révision ${number} · ${table.title}`,
    rows: table.rows.map(row => {
      const cells = row.cells.map(cell => ({ ...cell, key: cell.key.replace('revision1_', `revision${number}_`) }));
      const lineKey = priorityLineForPerspective(cells[0].key) ?? cells[0].key;
      const domain = ulisPriorityDomain(student, lineKey);
      const criterion = ulisPriorityCriterion(student, lineKey, domain);
      const label = [row.label, domain, criterion && priorityCriterionLabel(criterion)].filter(Boolean).join(' · ');
      return { ...row, label, cells };
    }),
  })));
}

export function findUlisCell(student: Student, key: string, pageNumber?: number, count?: number) {
  for (const page of pageNumber === undefined ? ulisPages : ulisPages.filter(page => page.page === pageNumber)) {
    const tables = getUlisTables(page, student, count);
    for (const [tableIndex, table] of tables.entries()) {
      const rowIndex = table.rows.findIndex(row => row.cells.some(cell => cell.key === key));
      if (rowIndex >= 0) return { pageNumber: page.page, table, tableIndex, rowIndex };
    }
  }
  return undefined;
}
