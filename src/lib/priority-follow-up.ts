import { z } from 'zod';
import { diagnosticPreparationSchema, sameDiagnosticPreparation, type DiagnosticPreparation } from './diagnostic-observation-preparation';
import { classroomReviewExcerpt } from './interview-transfer';
import { isUlisCellKey } from './ulis-template';
import type { Student } from '@/types';

export const followUpTitle = 'Observation suivante à préparer';
export const followUpObservationLabel = 'Observation de suivi';
export const followUpObservationQuestion = 'Qu’avez-vous observé lors de cet essai ?';
export const followUpSourceLimits = { review: 5000, objective: 1200, assessment: 1200 } as const;
export const followUpSourceSchema = z.object({
  review: z.string().refine(value => !!value.trim()),
  objective: z.string(),
  assessment: z.string(),
}).strict();
export type FollowUpSource = z.infer<typeof followUpSourceSchema>;
export const followUpAnalysisSchema = z.object({
  review: z.string().trim().min(1).max(followUpSourceLimits.review),
  objective: z.string().trim().max(followUpSourceLimits.objective),
  assessment: z.string().trim().max(followUpSourceLimits.assessment),
  detail: z.string().trim().max(1200).optional(),
}).strict();
export type FollowUpAnalysis = z.infer<typeof followUpAnalysisSchema>;
export const followUpSuggestionSchema = z.union([
  diagnosticPreparationSchema,
  z.object({ question: z.string().trim().min(1).max(700) }).strict(),
]);
export type FollowUpSuggestion = z.infer<typeof followUpSuggestionSchema>;

export const priorityFollowUpSchema = diagnosticPreparationSchema.extend({ source: followUpSourceSchema });
export type PriorityFollowUp = z.infer<typeof priorityFollowUpSchema>;
export const followUpObservationContextSchema = z.object({
  previousReview: followUpAnalysisSchema.shape.review,
  preparation: diagnosticPreparationSchema,
}).strict();

export type SavePriorityFollowUp = (line: string, input: PriorityFollowUp | null, expected?: PriorityFollowUp) => Promise<void>;
export type RecordPriorityFollowUp = (line: string, observation: string, expected: PriorityFollowUp) => Promise<void>;

export function followUpKeys(line: string) {
  if (!/^revision[1-9]\d*_plan_[1-3]_1$/.test(line) || !isUlisCellKey(line)) return undefined;
  const prefix = line.slice(0, -1);
  return { review: prefix + '6', objective: prefix + '2', assessment: prefix + '5' };
}

export function followUpSource(student: Pick<Student, 'ulis2018'>, line: string): FollowUpSource | undefined {
  const keys = followUpKeys(line);
  if (!keys) return undefined;
  return followUpSourceSchema.safeParse({
    review: student.ulis2018?.[keys.review] ?? '',
    objective: student.ulis2018?.[keys.objective] ?? '',
    assessment: student.ulis2018?.[keys.assessment] ?? '',
  }).data;
}

export function sameFollowUpSource(first: FollowUpSource, second?: FollowUpSource) {
  return first.review === second?.review && first.objective === second?.objective && first.assessment === second?.assessment;
}

export function savedPriorityFollowUp(student: Student, line: string) {
  return priorityFollowUpSchema.safeParse(student.ulisPriorityFollowUps?.[line]).data;
}

export function samePriorityFollowUp(first?: PriorityFollowUp, second?: PriorityFollowUp) {
  return first ? sameFollowUpSource(first.source, second?.source) && sameDiagnosticPreparation(first, second) : second === undefined;
}

export function currentPriorityFollowUp(student: Student, line: string) {
  const saved = savedPriorityFollowUp(student, line);
  const source = followUpSource(student, line);
  return source && sameFollowUpSource(source, saved?.source) ? saved : undefined;
}

export function formatPriorityFollowUp(preparation: DiagnosticPreparation): string {
  return [followUpTitle, formatFollowUpConditions(preparation)].join('\n');
}

export function formatFollowUpConditions(preparation: DiagnosticPreparation): string {
  return ['Tâche à proposer · ' + preparation.task,
    'Conditions à comparer · ' + preparation.comparison, 'Trace à relever · ' + preparation.record].join('\n');
}

export function followUpExcerpt(value: string, limit: number) {
  const text = value.trim();
  if (text.length <= limit) return text;
  const classroomExcerpt = classroomReviewExcerpt(text, limit);
  if (classroomExcerpt) return classroomExcerpt;
  const half = Math.floor((limit - 5) / 2);
  return text.slice(0, half) + '\n[…]\n' + text.slice(-half);
}
