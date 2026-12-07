import type { Student } from '@/types';
import type { CompleteInterviewChoice } from './interview-draft';
import { difficultyAnalysisDomain, domainDiagnosticSteps, interviewDomains, observationSteps, planSteps,
  priorityPerspectiveSteps, projectLines, recommendedDomain, revisionDateStep, rowSteps, type InterviewStep } from './ppi-interview';
import { ulisPages, type UlisTable } from './ulis-template';

export interface CompleteInterviewSection {
  id: string;
  title: string;
  steps: InterviewStep[];
  domain?: string;
  lineKey?: string;
}

export const completeExtraLabels = {
  renseignements: 'Notifications, PAI, cursus et famille',
  suivis: 'Transport, suivis extérieurs et activités',
  horaires: 'Emploi du temps',
  parcours: 'Parcours professionnel et stages',
  grille: 'Grille détaillée des besoins éducatifs particuliers',
} as const;

export function completeInterviewLines(student: Student) {
  const lines = projectLines(student);
  const latest = lines.at(-1)?.revision;
  return lines.filter(line => line.revision === latest);
}

export function initialCompleteInterviewChoice(student: Student): CompleteInterviewChoice {
  const lines = completeInterviewLines(student);
  const active = lines.filter(line => line.domain || line.occupied);
  const domain = recommendedDomain(student).title;
  const priorities = (active.length ? active : lines.slice(0, 1)).map(line => ({
    lineKey: line.cells[0].key, domain: line.domain ?? domain,
  }));
  return { mode: 'complete', domains: [], priorities, extras: ['renseignements', 'suivis'], includeReview: false };
}

function tableSection(page: number, table: UlisTable): CompleteInterviewSection {
  return { id: table.rows[0].cells[0].key, title: table.title,
    steps: table.rows.flatMap((_, index) => rowSteps(page, table, index)) };
}

export function completeInterviewSections(student: Student, choice: CompleteInterviewChoice): CompleteInterviewSection[] {
  const administration = ulisPages[1];
  const [identity, ...extraTables] = administration.tables;
  const sections = [tableSection(administration.page, identity)];
  if (choice.extras.includes('renseignements')) sections.push(...extraTables.map(table => tableSection(administration.page, table)));
  if (choice.extras.includes('suivis')) sections.push(...ulisPages[2].tables.map(table => tableSection(3, table)));

  const domains = new Set([...choice.domains, ...choice.priorities.map(priority => priority.domain)]);
  for (const domain of interviewDomains.filter(domain => domains.has(domain.title))) {
    sections.push({ id: domain.success.key, title: 'Diagnostic · ' + domain.title, domain: domain.title,
      steps: [...observationSteps(domain), ...domainDiagnosticSteps(domain.title)] });
  }
  const analysis = ulisPages[5].tables[0];
  const analysisDomains = [...domains].map(difficultyAnalysisDomain);
  analysis.rows.forEach((row, index) => {
    if (!analysisDomains.includes(row.label)) return;
    const sources = [...domains].filter(domain => difficultyAnalysisDomain(domain) === row.label);
    sections.push({ id: row.cells[0].key, title: 'Analyse des besoins · ' + row.label,
      domain: sources.length === 1 ? sources[0] : undefined, steps: rowSteps(6, analysis, index) });
  });

  const lines = projectLines(student);
  const revisions = new Set<number>();
  const reviews: CompleteInterviewSection[] = [];
  for (const line of lines) {
    const priority = choice.priorities.find(priority => priority.lineKey === line.cells[0].key);
    if (!priority) continue;
    const [need, objective, device, transfer, assessment, review] = planSteps(line.cells);
    const dates = revisions.has(line.revision) ? [] : [revisionDateStep({ key: 'revision' + line.revision + '_date' })];
    revisions.add(line.revision);
    const context = { lineKey: priority.lineKey, domain: priority.domain };
    const title = line.title + ' · ' + priority.domain;
    sections.push({ id: priority.lineKey, title, ...context,
      steps: [...dates, ...priorityPerspectiveSteps(priority.lineKey), need, objective, device, transfer, assessment] });
    if (choice.includeReview) reviews.push({ id: review.cell.key, title: 'Bilan · ' + title, ...context, steps: [review] });
  }
  if (choice.includeReview) sections.push(...reviews, ...ulisPages[7].tables.map(table => tableSection(8, table)));
  for (const page of ulisPages) {
    const included = (page.page === 9 && choice.extras.includes('horaires'))
      || (page.page >= 11 && page.page <= 15 && choice.extras.includes('parcours'))
      || (page.page >= 17 && choice.extras.includes('grille'));
    if (included) sections.push(...page.tables.map(table => tableSection(page.page, table)));
  }
  return sections;
}
