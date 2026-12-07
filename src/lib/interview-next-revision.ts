import { z } from 'zod';
import { observationEvidenceSchema } from './interview-observation-reuse';
import { followUpAnalysisSchema } from './priority-follow-up';
import { isUlisDiagnosticDomain } from './ulis-template';

export const nextRevisionObjectiveLimit = 1500;
export const nextRevisionRationaleLimit = 1500;
export const nextRevisionDetailLimit = 1500;
export const nextRevisionObservationLimit = 2000;

export const nextRevisionAnalysisSchema = followUpAnalysisSchema.pick({ review: true, objective: true, assessment: true }).extend({
  domain: z.string().refine(isUlisDiagnosticDomain),
  detail: z.string().trim().max(nextRevisionDetailLimit),
  openingObservation: z.string().trim().max(nextRevisionObservationLimit).optional(),
});
export type NextRevisionAnalysis = z.infer<typeof nextRevisionAnalysisSchema>;

export const nextRevisionAdviceSchema = z.object({
  question: z.string().trim().max(800),
  rationale: z.string().trim().max(nextRevisionRationaleLimit),
  objective: z.string().trim().max(nextRevisionObjectiveLimit),
  evidence: observationEvidenceSchema,
}).strict().refine(result => result.question
  ? !result.objective && !result.rationale && !result.evidence.length
  : !!result.objective && !!result.rationale && result.evidence.length > 0);
export type NextRevisionAdvice = z.infer<typeof nextRevisionAdviceSchema>;
