import { diagnosticSections } from './ppi-diagnostic-criteria';
import { annualReviewSteps, domainDiagnosticSteps, interviewDomains, isStepFilled, prioritySteps, projectLines, reviewSteps, rowSteps, type InterviewStep } from './ppi-interview';
import { findUlisCell, readUlisCell, ulisPriorityDomain } from './ulis-template';
import { canRequestObservation } from './interview-observation-request';
import { planRevisionLabel } from './interview-plan-revision';
import { followUpKeys, followUpObservationLabel, followUpObservationQuestion } from './priority-follow-up';
import { countingClassroomTasks, pendingClassroomReview } from './interview-transfer';
import { completeInterviewSections, type CompleteInterviewSection } from './interview-complete';
import type { InterviewDraft, InterviewPathChoice, QuestionDraft } from './interview-draft';
import type { Student } from '@/types';

export type RowChoice = Extract<InterviewPathChoice, { mode: 'row' }>;
export type InitialInterviewChoice = RowChoice | Extract<InterviewPathChoice, { mode: 'annual' }>;
export type InterviewPath = { topic: string; steps: InterviewStep[]; choice: InterviewPathChoice; sections?: CompleteInterviewSection[];
  targetAnswered?: boolean; focusKey?: string; requestKey?: string };
export type InterviewResumeTarget = { revision: string; key?: string; requestObservation?: boolean };

export function targetsDiagnostic(choice: InterviewPathChoice, step: InterviewStep) {
  return !!step.criterion && choice.mode === 'row' && !!choice.cellKey
    && [step.cell.key, step.positionCell?.key].includes(choice.cellKey);
}

export function planRevisionForStep(choice: InterviewPathChoice, step: InterviewStep) {
  if (choice.mode !== 'row' || !choice.planRevision || choice.cellKey !== step.cell.key ||
    !step.planField || step.label !== planRevisionLabel(choice.planRevision.check)) return undefined;
  return choice.planRevision.expected.some(entry => entry.key === step.cell.key) ? choice.planRevision : undefined;
}

export function reopensInterviewStep(student: Student, choice: InterviewPathChoice, step: InterviewStep) {
  return targetsDiagnostic(choice, step) || !!planRevisionForStep(choice, step) || !!plannedObservationForStep(choice, step) ||
    (choice.mode === 'row' && !!choice.classroomReview && step.priorityReview && choice.cellKey === step.cell.key &&
      pendingClassroomReview(readUlisCell(student, step.cell)) !== undefined);
}

export function plannedObservationForStep(choice: InterviewPathChoice, step: InterviewStep) {
  if (choice.mode !== 'row' || !choice.plannedObservation || !step.priorityReview || choice.cellKey !== step.cell.key ||
    followUpKeys(choice.rowKey)?.review !== step.cell.key) return undefined;
  return choice.plannedObservation;
}

export function resolveInterviewRow(student: Student, choice: RowChoice) {
  const address = findUlisCell(student, choice.rowKey, choice.pageNumber);
  if (!address) return undefined;
  const { table, rowIndex } = address;
  const row = table.rows[rowIndex];
  if (row.cells[0].key !== choice.rowKey || (choice.cellKey && !row.cells.some(cell => cell.key === choice.cellKey))) return undefined;
  const steps = rowSteps(choice.pageNumber, table, rowIndex);
  if (choice.planRevision && !steps.some(step => planRevisionForStep(choice, step))) return undefined;
  if (choice.plannedObservation && (choice.planRevision || !steps.some(step => plannedObservationForStep(choice, step)))) return undefined;
  if (choice.classroomReview && (choice.planRevision || choice.plannedObservation ||
    !steps.some(step => step.priorityReview && step.cell.key === choice.cellKey))) return undefined;
  const topic = choice.pageNumber === 4 || choice.pageNumber === 5 ? row.label : table.title + ' · ' + row.label;
  return { ...address, path: { choice, topic, steps } };
}

export function resolveInterviewPath(student: Student, choice: InterviewPathChoice): InterviewPath | undefined {
  if (choice.mode === 'complete') {
    const sections = completeInterviewSections(student, choice);
    return { choice, topic: 'PPI complet', sections, steps: sections.flatMap(section => section.steps) };
  }
  if (choice.mode === 'row') return resolveInterviewRow(student, choice)?.path;
  if (choice.mode === 'annual') return { choice, topic: 'Bilan annuel', steps: annualReviewSteps() };
  if (choice.mode === 'diagnostic') {
    const section = diagnosticSections.find(item => item.domain === choice.domain);
    return section && { choice, topic: section.title, steps: domainDiagnosticSteps(choice.domain) };
  }
  const line = projectLines(student).find(candidate => candidate.cells[0].key === choice.lineKey);
  if (!line) return undefined;
  if (choice.mode === 'review') return { choice, topic: 'Bilan · ' + line.title, steps: reviewSteps(line.cells) };
  const domain = interviewDomains.find(candidate => candidate.title === choice.domain);
  return domain && { choice, topic: domain.title, steps: prioritySteps(domain, line.cells) };
}

export function interviewPathSteps(path: InterviewPath) {
  const key = path.choice.mode === 'row' ? path.choice.cellKey : undefined;
  return key ? path.steps.filter(step => step.cell.key === key || step.positionCell?.key === key) : path.steps;
}

export function isInterviewDraftComplete(student: Student, draft: InterviewDraft) {
  const choice = draft.choice;
  if (choice.mode === 'priority') {
    const domain = ulisPriorityDomain(student, choice.lineKey);
    if (domain && domain !== choice.domain) return false;
  }
  const path = resolveInterviewPath(student, choice);
  if (!path) return false;
  const steps = interviewPathSteps(path);
  return steps.length > 0 && steps.every(step => isStepFilled(student, step) && !reopensInterviewStep(student, choice, step));
}

export function interviewDraftQuestions(draft: InterviewDraft) {
  const { state } = draft;
  return [...(state.reportedQuestions ?? []), ...(state.stage === 'questions' && state.question ? [state.question] : [])];
}

export function hasQuestionWork(draft: QuestionDraft) {
  return !!(draft.answer.trim() || draft.followUp.trim() || draft.history.length || draft.proposal !== null || draft.reusedObservations ||
    draft.diagnosticComparison || draft.classroomEvidence || draft.pupilExpression || draft.observationRequest ||
    draft.pupilChoiceTrial || draft.countingTransfer || draft.revisionPlan || draft.annualReviewSources);
}

export function draftStepsForReview(student: Student, draft: InterviewDraft) {
  const path = resolveInterviewPath(student, draft.choice);
  if (!path || draft.state.stage !== 'questions') return [];
  const answers = new Map(interviewDraftQuestions(draft).map(item => [item.key, item.draft]));
  const keys = new Set([...(draft.state.question ? [draft.state.question.key] : []), ...draft.deferred, ...answers.keys()]);
  const fields = new Map(interviewPathSteps(path).map(step => [step.cell.key, step]));
  const planIncomplete = path.choice.mode === 'priority' && path.steps.some(step =>
    ['ulis', 'transfer', 'assessment'].includes(step.planField ?? '') && !isStepFilled(student, step));
  return [...keys].flatMap(key => {
    const step = fields.get(key);
    if (!step || (isStepFilled(student, step) && !reopensInterviewStep(student, path.choice, step))) return [];
    const answer = answers.get(key);
    const revisionPlan = planIncomplete ? answer?.revisionPlan : undefined;
    if (answer?.revisionPlan && !revisionPlan && !draft.deferred.includes(key) &&
      !hasQuestionWork({ ...answer, revisionPlan: undefined })) return [];
    const plannedObservation = plannedObservationForStep(path.choice, step);
    const countingPrompt = step.planField === 'transfer' && answer?.countingTransfer
      ? countingClassroomTasks[answer.countingTransfer.task].prompt : undefined;
    const section = path.sections?.find(section => section.steps.includes(step));
    const label = revisionPlan ? 'Actions et évaluation de la priorité'
      : plannedObservation ? followUpObservationLabel : step.label;
    return [{ key, label: section ? section.title + ' · ' + label : label,
      question: revisionPlan?.question || answer?.followUp || (plannedObservation ? followUpObservationQuestion
        : planRevisionForStep(path.choice, step)?.question || countingPrompt || step.question),
      deferred: draft.deferred.includes(key), hasProposal: answer?.proposal != null || !!revisionPlan?.proposal,
      canRequest: !revisionPlan && canRequestObservation(step), hasRequest: !!answer?.observationRequest?.message?.trim() }];
  });
}
