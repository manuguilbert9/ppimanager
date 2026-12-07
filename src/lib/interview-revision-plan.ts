import { z } from 'zod';
import { isUlisDiagnosticDomain } from './ulis-template';
import { priorityCriterionDomain, priorityCriterionIds } from './ppi-diagnostic-criteria';

export const revisionPlanFields = ['device', 'transfer', 'assessment'] as const;
export type RevisionPlanField = typeof revisionPlanFields[number];
export const revisionPlanTextLimit = 2000;
export const revisionPlanAnswerLimit = 1800;
export const revisionPlanTurnsLimit = 12;
const planText = z.string().trim().max(revisionPlanTextLimit);
const answer = z.string().trim().min(1).max(revisionPlanAnswerLimit);
const dialogue = z.array(z.object({ question: z.string().trim().min(1).max(800), answer }).strict()).max(revisionPlanTurnsLimit);

export const revisionPlanAnalysisSchema = z.object({
  domain: z.string().refine(isUlisDiagnosticDomain),
  priorityCriterion: z.enum(priorityCriterionIds).optional(),
  objective: planText.min(1),
  device: planText,
  transfer: planText,
  assessment: planText,
  turns: dialogue.min(1),
}).strict().refine(plan => revisionPlanFields.some(field => !plan[field]) &&
  (!plan.priorityCriterion || plan.domain === priorityCriterionDomain(plan.priorityCriterion)));
export type RevisionPlanAnalysis = z.infer<typeof revisionPlanAnalysisSchema>;

const planValues = z.object({ device: planText, transfer: planText, assessment: planText });
export const revisionPlanReplySchema = planValues.extend({
  question: z.string().trim().max(800),
  guidance: z.string().trim().max(800),
}).strict().refine(reply => reply.question
  ? !!reply.guidance && revisionPlanFields.every(field => !reply[field])
  : !reply.guidance && revisionPlanFields.some(field => !!reply[field]));
export type RevisionPlanReply = z.infer<typeof revisionPlanReplySchema>;
export type RevisionPlanValues = z.infer<typeof planValues>;
export const revisionPlanDraftSchema = z.object({
  answer: z.string().max(revisionPlanAnswerLimit),
  turns: dialogue,
  question: z.string().max(800),
  guidance: z.string().max(800),
  proposal: z.object({
    fields: planValues,
    selected: z.array(z.enum(revisionPlanFields)).max(revisionPlanFields.length),
    version: z.string().regex(/^[0-9a-f]{64}$/),
    manual: z.literal(true).optional(),
  }).strict().optional(),
}).strict();
export type RevisionPlanDraft = z.infer<typeof revisionPlanDraftSchema>;
