import { z } from 'zod';
import { documentFindingsSchema } from './interview-documents';
import { diagnosticNarrativePositions, diagnosticNarrativeProposalSchema, narrativeLabels } from './interview-narrative';
import { isUlisCellKey, isUlisDiagnosticDomain, ulisDiagnosticRows } from './ulis-template';
import { diagnosticDomains, priorityCriterionDomain, priorityCriterionIds, readingPriorityIds } from './ppi-diagnostic-criteria';
import { observationEvidenceSchema, reusableObservationLimit } from './interview-observation-reuse';
import { diagnosticTrialDraftsSchema } from './diagnostic-trials';
import { classroomEvidenceDraftSchema, countingTransferChoiceSchema, countingTransferTimingSchema } from './interview-transfer';
import { observationRequestDraftSchema } from './interview-observation-request';
import { planRevisionSchema } from './interview-plan-revision';
import { priorityFollowUpSchema } from './priority-follow-up';
import { pupilExpressionDraftSchema } from './interview-perspectives';
import { priorityActivitySchema } from './interview-priority-comparison';
import { revisionPlanDraftSchema } from './interview-revision-plan';

const cell = z.string().refine(isUlisCellKey);
export const completeInterviewExtras = ['renseignements', 'suivis', 'horaires', 'parcours', 'grille'] as const;
const observationDomain = z.string().refine(isUlisDiagnosticDomain);
const completeInterviewChoice = z.object({
  mode: z.literal('complete'),
  domains: z.array(observationDomain).max(ulisDiagnosticRows.length),
  priorities: z.array(z.object({
    lineKey: cell.refine(key => /^revision[1-9]\d*_plan_[1-3]_1$/.test(key)),
    domain: observationDomain,
    priorityCriterion: z.enum(priorityCriterionIds).optional(),
  }).refine(priority => !priority.priorityCriterion || priorityCriterionDomain(priority.priorityCriterion) === priority.domain)).max(3),
  extras: z.array(z.enum(completeInterviewExtras)).max(completeInterviewExtras.length),
  includeReview: z.boolean(),
});
export type CompleteInterviewChoice = z.infer<typeof completeInterviewChoice>;

const path = z.discriminatedUnion('mode', [
  completeInterviewChoice,
  z.object({ mode: z.literal('priority'), domain: z.string().max(200), lineKey: cell, priorityActivity: priorityActivitySchema.optional(),
    priorityCriterion: z.enum(priorityCriterionIds).optional(), readingPriority: z.enum(readingPriorityIds).optional() }),
  z.object({ mode: z.literal('review'), lineKey: cell }),
  z.object({ mode: z.literal('annual') }),
  z.object({ mode: z.literal('diagnostic'), domain: z.enum(diagnosticDomains) }),
  z.object({ mode: z.literal('row'), pageNumber: z.number().int().positive(), rowKey: cell, cellKey: cell.optional(),
    planRevision: planRevisionSchema.optional(), plannedObservation: priorityFollowUpSchema.optional(), classroomReview: z.literal(true).optional() }),
]).refine(choice => {
  if (choice.mode !== 'priority') return true;
  const criterion = choice.priorityCriterion ?? choice.readingPriority;
  return !criterion || priorityCriterionDomain(criterion) === choice.domain;
}).transform(choice => {
  if (choice.mode !== 'priority' || !choice.readingPriority) return choice;
  const { readingPriority, ...current } = choice;
  return { ...current, priorityCriterion: current.priorityCriterion ?? readingPriority };
});
export type InterviewPathChoice = z.infer<typeof path>;

export const MAX_INTERVIEW_DIALOGUE_LENGTH = 10000;
export const MAX_INTERVIEW_HISTORY = 50;

export function interviewDialogueLength(turns: { question: string; answer: string }[]) {
  return turns.reduce((length, turn) => length + turn.question.length + turn.answer.length, 0);
}

export const questionDraftSchema = z.object({
  answer: z.string().max(30000),
  followUp: z.string().max(1000),
  teaching: z.string().max(1600),
  history: z.array(z.object({ question: z.string().max(1000), answer: z.string().max(10000) })).max(MAX_INTERVIEW_HISTORY),
  proposal: z.string().max(30000).nullable(),
  reviewNote: z.string().max(1500).optional(),
  position: z.string().max(200).optional(),
  diagnosticBaseline: z.object({ observation: z.string().max(30000), position: z.string().max(200) }).optional(),
  diagnosticComparison: z.object({ enabled: z.boolean(), trials: diagnosticTrialDraftsSchema }).strict().optional(),
  classroomEvidence: z.object({ enabled: z.boolean(), draft: classroomEvidenceDraftSchema }).strict().optional(),
  pupilExpression: z.object({ enabled: z.boolean(), draft: pupilExpressionDraftSchema, needsEdit: z.boolean().optional() }).strict().optional(),
  pupilChoiceTrial: z.object({ enabled: z.boolean(), assessment: z.string().max(30000), copyAssessment: z.boolean() }).strict().optional(),
  countingTransfer: countingTransferChoiceSchema.extend({
    assessment: z.string().max(30000), copyAssessment: z.boolean(),
    timing: countingTransferTimingSchema.optional(),
  }).optional(),
  observationRequest: observationRequestDraftSchema.optional(),
  revisionPlan: revisionPlanDraftSchema.optional(),
  annualReviewSources: z.array(cell).max(reusableObservationLimit).optional(),
  planAtAnalysis: z.string().max(32000).optional(),
  reusedObservations: z.object({
    signature: z.string().max(85_000),
    evidence: observationEvidenceSchema,
  }).strict().optional(),
});
export type QuestionDraft = z.infer<typeof questionDraftSchema>;

const savedQuestion = z.object({ key: cell, draft: questionDraftSchema });
const reportedQuestions = z.array(savedQuestion).max(32).refine(
  questions => JSON.stringify(questions).length <= 100_000,
);

export const narrativeDraftSchema = z.object({
  text: z.string().max(30000),
  proposals: z.array(z.union([z.object({
    label: z.enum(narrativeLabels),
    text: z.string().max(10000),
    selected: z.boolean(),
    evidence: z.array(z.string().max(2500)).max(4),
  }), diagnosticNarrativeProposalSchema.extend({ selected: z.boolean() })])).max(narrativeLabels.length).nullable()
    .refine(proposals => !proposals || proposals.every(proposal =>
      !('criterion' in proposal) || diagnosticNarrativePositions(proposal.criterion).includes(proposal.position))),
});
export type NarrativeDraft = z.infer<typeof narrativeDraftSchema>;

export const interviewDraftSchema = z.object({
  version: z.literal(1),
  revision: z.string().uuid(),
  choice: path,
  deferred: z.array(cell).max(1500),
  documentFindings: documentFindingsSchema.optional(),
  state: z.discriminatedUnion('stage', [
    z.object({ stage: z.literal('narrative'), draft: narrativeDraftSchema, previousNarrative: z.string().max(6500).optional(),
      reportedQuestions: reportedQuestions.optional() }),
    z.object({ stage: z.literal('questions'), narrative: z.string().max(6500),
      question: savedQuestion.nullable(), reportedQuestions: reportedQuestions.optional() }),
  ]),
}).strict().refine(draft => draft.choice.mode === 'complete' || draft.deferred.length <= 100);

export type InterviewDraft = z.infer<typeof interviewDraftSchema>;
