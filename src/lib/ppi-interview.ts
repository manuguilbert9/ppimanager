import type { Student } from '@/types';
import type { PriorityReviewPlan } from './interview-review';
import { pendingClassroomReview, type TransferPlanSource } from './interview-transfer';
import { diagnosticObservationExcerpt } from './diagnostic-trials';
import { followUpExcerpt } from './priority-follow-up';
import { annualPriorityReviewExcerpt, annualRegulationAnalysis, type AnnualReviewField, type AnnualReviewSource } from './interview-annual-review';
import { canReuseObservations, reusableObservationLimit, reusableObservationTextLimit, type ReusableObservation } from './interview-observation-reuse';
import { perspectiveKinds, perspectiveQuestions, pupilExpressionExcerpt, type PerspectiveKind } from './interview-perspectives';
import { diagnosticCells, diagnosticCriteria, diagnosticPositionPending, diagnosticSections, type DiagnosticCriterionId,
  type DiagnosticObservation, type PriorityCriterion } from './ppi-diagnostic-criteria';
import { getUlisTables, isUlisDateKey, perspectiveCellsForPriority, priorityLineForPerspective, readUlisCell, ulisDiagnosticRows, ulisPages,
  ulisPriorityDomain, ulisPriorityCriterion, type UlisCell, type UlisTable } from './ulis-template';

export interface InterviewStep {
  cell: UlisCell;
  label: string;
  question: string;
  guidance: string;
  example?: string;
  direct?: boolean;
  optional?: boolean;
  criterion?: DiagnosticCriterionId;
  positionCell?: UlisCell;
  planField?: 'need' | 'objective' | 'ulis' | 'transfer' | 'assessment';
  priorityReview?: boolean;
  perspective?: PerspectiveKind;
}

// Les domaines viennent des deux pages d'évaluation diagnostique de la trame.
export const interviewDomains = ulisDiagnosticRows.map(row => ({ title: row.label, success: row.cells[0], difficulty: row.cells[1] }));

export function recommendedDomain(student: Student) {
  const partial = interviewDomains.find(domain =>
    !!readUlisCell(student, domain.success).trim() !== !!readUlisCell(student, domain.difficulty).trim());
  const priorities = [...(student.priorityNeeds ?? []).map(n => [n.domain, n.label].join(' ')),
    ...(student.academicLevels ?? []).map(l => l.domain)].join(' ').toLocaleLowerCase('fr');
  return partial ?? interviewDomains.find(d => priorities.includes(d.title.toLocaleLowerCase('fr'))) ?? interviewDomains[0];
}

export function projectLines(student: Student) {
  const revisions = getUlisTables(ulisPages[6], student);
  return revisions.filter(table => table.rows[0].cells.length === 6).flatMap(table => table.rows.map(row => {
    const revision = row.cells[0].key.split('_')[0];
    const filled = row.cells.slice(0, 5).filter(cell => readUlisCell(student, cell).trim()).length;
    const reviewed = !!readUlisCell(student, row.cells[5]).trim();
    const domain = ulisPriorityDomain(student, row.cells[0].key);
    const hasPerspectives = perspectiveCellsForPriority(row.cells[0].key).some(cell => readUlisCell(student, cell).trim());
    return {
      revision: Number(revision.slice('revision'.length)),
      title: table.title.split(' · ')[0] + ' · ' + row.label,
      cells: row.cells,
      domain,
      priorityCriterion: ulisPriorityCriterion(student, row.cells[0].key, domain),
      need: readUlisCell(student, row.cells[0]),
      date: readUlisCell(student, { key: revision + '_date' }),
      origin: row.cells[0].key === revision + '_plan_1_1' ? student.ulisRevisionOrigins?.[revision] : undefined,
      planned: filled > 0,
      occupied: filled > 0 || reviewed || hasPerspectives,
      reviewed,
      inProgress: !reviewed && filled < 5 && (filled > 0 || !!domain || hasPerspectives),
    };
  }));
}

export function recommendedLineIndex(lines: ReturnType<typeof projectLines>, review = false) {
  if (review) {
    const latestPlanned = [...lines].reverse().find(line => line.planned)?.revision;
    const unreviewed = lines.findIndex(line => line.revision === latestPlanned && line.planned && !line.reviewed);
    return unreviewed >= 0 ? unreviewed : Math.max(0, lines.findIndex(line => line.revision === latestPlanned && line.planned));
  }
  const latest = lines.at(-1)?.revision;
  const ongoing = lines.findIndex(line => line.revision === latest && line.inProgress);
  if (ongoing >= 0) return ongoing;
  const available = lines.findIndex(line => line.revision === latest && !line.occupied);
  return available >= 0 ? available : Math.max(0, lines.findIndex(line => line.revision === latest));
}

function projectDetails(): InterviewStep[] {
  return ulisPages[1].tables[0].rows.filter(row => row.cells[0].key !== 'sortieUlis')
      .map(row => ({ cell: row.cells[0], label: row.label, direct: true,
        question: 'Quel renseignement indiquer pour « ' + row.label + ' » ?',
        guidance: 'Utilisez les informations confirmées du dossier ou reportez ce renseignement.' }));
}

const planLabels = ['Besoin prioritaire', 'Compétence visée', 'Action dans le dispositif',
  'Transfert en classe', 'Évaluation', 'Bilan de la priorité'] as const;

export function planContext(student: Student, plan: UlisCell[]): string {
  return plan.slice(0, 5).map((cell, index) => {
    const value = readUlisCell(student, cell).trim();
    return value ? planLabels[index] + ' — ' + value.slice(0, 500) : '';
  }).filter(Boolean).join('\n');
}

export function priorityReviewPlan(student: Student, plan: UlisCell[]): PriorityReviewPlan {
  const [, objective, device, transfer, assessment] = plan;
  return {
    objective: readUlisCell(student, objective).trim().slice(0, 1200),
    assessment: readUlisCell(student, assessment).trim().slice(0, 1200),
    device: readUlisCell(student, device).trim().slice(0, 1200),
    transfer: readUlisCell(student, transfer).trim().slice(0, 1200),
  };
}

export function transferSourceForPlan(student: Student, plan: UlisCell[]): TransferPlanSource | undefined {
  const { objective, device } = priorityReviewPlan(student, plan);
  return objective || device ? { objective, device } : undefined;
}

export function previousRevisionContext(student: Student, line: ReturnType<typeof projectLines>[number], lines: ReturnType<typeof projectLines>) {
  const origin = line.origin;
  if (!origin) return '';
  const source = lines.find(candidate => candidate.cells[0].key === origin.fromLineKey);
  if (!source && !origin.priorReview) return '';
  const date = origin.priorReview ? origin.priorProjectDate : source?.date;
  return [
    origin.rationale ? 'Motif de la révision · ' + origin.rationale : '',
    ['Bilan antérieur', source?.title, date && 'projet du ' + date].filter(Boolean).join(' · '),
    origin.priorReview ?? (source && readUlisCell(student, source.cells[5]).trim().slice(0, 1200)),
    origin.observation ? 'Observation à l’ouverture de cette révision · ' + origin.observation.slice(0, 1200) : '',
  ].filter(Boolean).join('\n');
}

const annualReviewPrompts: Record<string, { question: string; guidance: string }> = {
  bilanDate: { question: 'À quelle date ce bilan annuel est-il rédigé ?', guidance: 'Indiquez la date retenue par l’équipe.' },
  outilsEvaluation: { question: 'Sur quelles observations ou traces repose ce bilan ?', guidance: 'Nommez les tâches témoins, grilles ou productions réellement utilisées.' },
  bilan_1_1: { question: 'Qu’est-ce qui a changé dans l’engagement ou l’autonomie ?', guidance: 'Décrivez des faits observés, dans leur contexte et avec les aides disponibles.' },
  bilan_1_2: { question: 'Quel ajustement de l’accompagnement proposez-vous ?', guidance: 'Précisez le geste, le contexte et ce qui permettra de le réexaminer.' },
  bilan_2_1: { question: 'Quels apprentissages l’élève peut-il maintenant mobiliser ?', guidance: 'Situez les réalisations et l’aide utilisée, y compris si elle reste indispensable.' },
  bilan_2_2: { question: 'Quelles compétences reprendre, prolonger ou viser ensuite ?', guidance: 'Reliez la décision aux réalisations récentes et précisez dans quel contexte la travailler.' },
  perspectivesScolarisation: { question: 'Quelles conditions prévoir pour la prochaine étape de scolarisation ?', guidance: 'Indiquez les aides à transmettre, les situations à préparer et les décisions qui restent à prendre.' },
};

export function reviewSteps(plan: UlisCell[]): InterviewStep[] {
  return [priorityReviewStep(plan[5]), ...annualReviewSteps()];
}

function priorityReviewStep(cell: UlisCell): InterviewStep {
  return { cell, label: planLabels[5], priorityReview: true, question: 'Qu’avez-vous observé récemment pour cette priorité ?',
    guidance: 'Datez l’observation et décrivez la tâche, ce que l’élève a fait et les aides utilisées. S’il a réutilisé la stratégie dans une autre activité, décrivez aussi cette situation. Dites ce que l’équipe décide pour la suite si elle en a convenu.' };
}

export function annualReviewSteps(): InterviewStep[] {
  return ulisPages[7].tables.flatMap(table => table.rows.flatMap((_, index) => rowSteps(8, table, index)));
}

export function annualReviewSources(student: Student, lines = projectLines(student), field?: AnnualReviewField): AnnualReviewSource[] {
  const reviews = lines.filter(line => line.reviewed).map(line => {
    const key = line.cells[5].key;
    const review = readUlisCell(student, line.cells[5]);
    return { line, key, review, pending: pendingClassroomReview(review) !== undefined };
  });
  const replaced = new Set(reviews.flatMap(({ line, pending }) => line.origin && !pending ? [line.origin.fromLineKey] : []));
  const priorities: AnnualReviewSource[] = reviews.sort((first, second) =>
    Number(first.pending) - Number(second.pending) || second.line.revision - first.line.revision).map(({ line, key, review, pending }) => {
    const dateKey = 'revision' + line.revision + '_date';
    return {
      key,
      kind: 'priority',
      label: [line.title, pending && 'Classe à observer', line.date && 'projet du ' + line.date].filter(Boolean).join(' · ').slice(0, 240),
      text: annualPriorityReviewExcerpt(review),
      expected: { [key]: review, [dateKey]: student.ulis2018?.[dateKey] ?? '' },
      earlier: replaced.has(line.cells[0].key),
      ...(pending ? { classroomPending: true } : {}),
    };
  });
  const analysis = field && annualRegulationAnalysis[field];
  if (!analysis) return priorities;
  const { key, label } = analysis;
  const text = readUlisCell(student, { key });
  return text.trim()
    ? [{ key, kind: 'analysis', label, text: followUpExcerpt(text, reusableObservationTextLimit), expected: { [key]: text }, earlier: false }, ...priorities]
    : priorities;
}

const analysisRowsByDomain = new Map([
  ['Langage oral', 'Langage oral'], ['Lecture', 'Lecture'], ['Écriture', 'Écriture'],
  ['Nombres et calcul', 'Maths'], ['Résolution de problèmes', 'Maths'], ['Géométrie, grandeurs, mesures', 'Maths'],
  ['Espace', 'Espace / Temps'], ['Temps', 'Espace / Temps'],
  ['Autonomie et initiative', 'Attitudes d’élèves'], ['Posture face aux apprentissages', 'Attitudes d’élèves'],
  ['Mémoire, attention, concentration', 'Fonctions cognitives'],
]);

export function difficultyAnalysisDomain(domain: string) {
  return analysisRowsByDomain.get(domain);
}

export function observationSteps(domain: typeof interviewDomains[number]): InterviewStep[] {
  return [
    { cell: domain.success, label: 'Point d’appui', question: 'Dans quelle activité cet élève réussit-il déjà quelque chose ?',
      guidance: 'Décrivez la tâche, ce que vous voyez ou entendez et l’aide éventuellement utilisée.',
      example: 'Pendant la lecture en binôme, l’élève retrouve le personnage principal en pointant son image.' },
    { cell: domain.difficulty, label: 'Obstacle observé', question: 'Dans une situation comparable, à quel moment la tâche devient-elle difficile ?',
      guidance: 'Situez le moment précis et décrivez l’action de l’élève. Pour une observation rapportée, précisez le rôle de la personne. Si l’élève décrit sa démarche, indiquez ce qu’il dit.',
      example: 'Après une consigne orale en deux étapes, l’élève réalise la première puis demande ce qui vient ensuite.' },
  ];
}

export function diagnosticStep(id: DiagnosticCriterionId): InterviewStep {
  const { position, observation } = diagnosticCells(id);
  const { label, question, guidance, example } = diagnosticCriteria[id];
  return { cell: observation, positionCell: position, label, question, guidance, example, criterion: id, optional: true };
}

export function domainDiagnosticSteps(domain: string): InterviewStep[] {
  return diagnosticSections.find(section => section.domain === domain)?.ids.map(diagnosticStep) ?? [];
}

export function priorityPerspectiveSteps(lineKey: string): InterviewStep[] {
  const cells = perspectiveCellsForPriority(lineKey);
  return perspectiveKinds.map((perspective, index) => ({
    ...perspectiveQuestions[perspective], cell: cells[index], perspective, optional: true,
  }));
}

export function diagnosticObservationsForPlan(student: Student, domain: string): DiagnosticObservation[] {
  const section = diagnosticSections.find(item => item.domain === domain);
  return section?.ids.flatMap(criterion => {
    const cells = diagnosticCells(criterion);
    const position = readUlisCell(student, cells.position).trim();
    const observation = readUlisCell(student, cells.observation).trim();
    return observation && cells.position.options.includes(position)
      ? [{ criterion, position, observation: diagnosticObservationExcerpt(observation, 1200) }] : [];
  }) ?? [];
}

export function observationsToReuse(student: Student, step: InterviewStep, scopedSteps: InterviewStep[], priorityCriterion?: PriorityCriterion) {
  if (!canReuseObservations(step.label)) return undefined;
  const need = step.planField === 'objective' ? scopedSteps.find(source => source.planField === 'need') : undefined;
  const sources = need ? [need, ...scopedSteps.filter(source => source !== need)] : scopedSteps;
  const observations: ReusableObservation[] = [];
  const expected: Record<string, string> = {};
  for (const source of sources) {
    if (source.cell.key === step.cell.key || observations.length >= reusableObservationLimit) continue;
    if (priorityCriterion && source !== need && source.criterion !== priorityCriterion && !source.perspective) continue;
    if (source !== need && !source.criterion && !source.perspective && !['Point d’appui', 'Obstacle observé'].includes(source.label)) continue;
    const raw = readUlisCell(student, source.cell);
    if (!raw.trim()) continue;
    let label = source.label;
    if (source.criterion && source.positionCell) {
      const position = readUlisCell(student, source.positionCell);
      if (diagnosticPositionPending(position)
        || !diagnosticCriteria[source.criterion].options.some(option => option.position === position.trim())) continue;
      label += ' · ' + position.trim();
      expected[source.positionCell.key] = position;
    }
    const summary = source.criterion ? diagnosticObservationExcerpt(raw.trim(), reusableObservationTextLimit)
      : source.perspective === 'student' ? pupilExpressionExcerpt(raw.trim(), reusableObservationTextLimit)
        : raw.trim().slice(0, reusableObservationTextLimit);
    observations.push({ label, text: summary.trimEnd() });
    expected[source.cell.key] = raw;
  }
  return observations.length ? { observations, expected } : undefined;
}

export function isStepFilled(student: Student, step: InterviewStep) {
  return Boolean(readUlisCell(student, step.cell).trim() &&
    (!step.positionCell || readUlisCell(student, step.positionCell).trim()));
}

export function stepSummary(student: Student, step: InterviewStep): string {
  const observation = readUlisCell(student, step.cell).trim();
  const position = step.positionCell && readUlisCell(student, step.positionCell).trim();
  return [position, observation].filter(Boolean).join('\n');
}

export function planSteps(plan: UlisCell[]): InterviewStep[] {
  return [
    { cell: plan[0], label: planLabels[0], planField: 'need', question: 'De quoi l’élève a-t-il besoin pour franchir cet obstacle ?',
      guidance: 'Reliez une condition de réussite à l’obstacle observé. Faites une place au point de vue de l’élève.',
      example: 'Pour poursuivre seul, l’élève a besoin de pouvoir retrouver la deuxième étape de la tâche.' },
    { cell: plan[1], label: planLabels[1], planField: 'objective', question: 'Quelle action l’élève apprendra-t-il à réaliser, et dans quelle situation ?',
      guidance: 'Choisissez une action observable et accessible à partir du point d’appui.',
      example: 'À partir d’une recette illustrée, réaliser deux étapes dans l’ordre avec un seul rappel.' },
    { cell: plan[2], label: planLabels[2], planField: 'ulis', question: 'Comment travaillerez-vous cette compétence dans le dispositif ULIS ?',
      guidance: 'Précisez le support, le geste de l’adulte et le moment où l’élève essaiera seul.' },
    { cell: plan[3], label: planLabels[3], planField: 'transfer', question: 'Comment l’élève pourra-t-il réutiliser cette compétence en classe de référence ?',
      guidance: 'Nommez l’activité de classe et le geste que l’élève pourra y reprendre. Précisez le support accessible et ce que fera l’adulte au moment prévu.' },
    { cell: plan[4], label: planLabels[4], planField: 'assessment', question: 'À quelle échéance et à quel signe verrez-vous que l’élève a progressé ?',
      guidance: 'Précisez une situation, un critère de réussite et un moment de vérification.',
      example: 'Dans trois semaines, sur quatre consignes comparables, observer combien sont réalisées avec la fiche seule.' },
    priorityReviewStep(plan[5]),
  ];
}

export function revisionDateStep(cell: UlisCell): InterviewStep {
  return { cell, label: 'Date de définition du projet', direct: true,
    question: 'À quelle date cette révision du projet est-elle définie ?', guidance: 'Indiquez la date convenue par l’équipe.' };
}

export function prioritySteps(domain: typeof interviewDomains[number], plan: UlisCell[]): InterviewStep[] {
  const analysisRow = ulisPages[5].tables[0].rows.find(r => r.label === analysisRowsByDomain.get(domain.title));
  const hypothesis: InterviewStep[] = analysisRow ? [{
    cell: analysisRow.cells[2], label: 'Hypothèse à vérifier', optional: true,
    question: 'Quelle condition de la tâche pourrait expliquer cet écart et comment la vérifier ?',
    guidance: 'Proposez une piste prudente à partir des faits, puis dites ce que vous comparerez en classe. Vous pouvez reporter cette étape.',
  }] : [];
  return [
    ...observationSteps(domain), ...domainDiagnosticSteps(domain.title), ...priorityPerspectiveSteps(plan[0].key),
    ...hypothesis, ...planSteps(plan).slice(0, 5),
    revisionDateStep({ key: plan[0].key.split('_')[0] + '_date' }),
    ...projectDetails(),
  ];
}

export function rowSteps(pageNumber: number, table: UlisTable, rowIndex: number): InterviewStep[] {
  const row = table.rows[rowIndex];
  if (pageNumber === 7) {
    const lineKey = priorityLineForPerspective(row.cells[0].key);
    if (lineKey) return priorityPerspectiveSteps(lineKey);
    return row.cells.length === 6 ? planSteps(row.cells) : [revisionDateStep(row.cells[0])];
  }
  if (pageNumber === 4 || pageNumber === 5) {
    if (row.criterion) return [diagnosticStep(row.criterion)];
    const domain = interviewDomains.find(domain => domain.success.key === row.cells[0].key);
    if (domain) return observationSteps(domain);
  }
  const direct = pageNumber <= 3 || pageNumber === 9;
  return row.cells.map((cell, index) => {
    const column = table.columns[index + 1];
    const label = row.cells.length === 1 ? row.label : row.label + ' · ' + column;
    const factual = direct || isUlisDateKey(cell.key) || !!cell.options;
    return { cell, label, direct: factual,
      question: cell.options ? 'Quel positionnement correspond aux situations que vous avez observées ?'
        : factual ? 'Quelle information pouvez-vous renseigner pour cette rubrique ?'
        : 'Que retenez-vous pour « ' + label + ' » ?',
      guidance: factual ? 'Appuyez-vous sur les renseignements connus. Vous pouvez reporter cette rubrique.'
        : 'Précisez la situation et les éléments utiles à l’équipe pour cette rubrique.',
      ...(pageNumber === 8 ? annualReviewPrompts[cell.key] : undefined),
    };
  });
}

// N'envoyer que des repères pédagogiques, jamais l'objet Student ni les rubriques administratives.
export function pedagogicalContext(student: Student, steps: InterviewStep[]) {
  return [
    student.level,
    ...(student.academicLevels ?? []).map(l => [l.domain, l.level, l.comment].filter(Boolean).join(' · ')),
    ...(student.priorityNeeds ?? []).map(n => n.label),
    ...(student.strengths?.academicSkills ?? []),
    ...(student.objectives ?? []).map(o => o.title),
    ...steps.filter(step => !step.direct).map(step => {
      const summary = stepSummary(student, step);
      const value = (step.perspective === 'student' ? pupilExpressionExcerpt(summary, 400 - step.label.length - 3) : summary).replace(/\n/g, ' · ');
      return value ? step.label + ' — ' + value : '';
    }),
  ].filter(Boolean).map(s => s!.slice(0, 400)).slice(-20).join('\n');
}
