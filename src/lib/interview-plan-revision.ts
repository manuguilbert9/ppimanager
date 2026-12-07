import { z } from 'zod';
import { reviewCheckKeys, reviewChecks, reviewFieldLabels, reviewFieldLimit, reviewFields, type ReviewCheck } from './interview-review';
import { isUlisCellKey } from './ulis-template';

const reviewPrompt = z.object({
  check: z.enum(reviewCheckKeys as [ReviewCheck, ...ReviewCheck[]]),
  question: z.string().max(650),
  evidence: z.array(z.object({
    field: z.enum(reviewFields), quote: z.string().min(1).max(1000),
  }).strict()).max(3),
}).strict();

export const planRevisionContextSchema = reviewPrompt.extend({ previousText: z.string().max(reviewFieldLimit) });
export const planRevisionSchema = reviewPrompt.extend({
  expected: z.array(z.object({
    key: z.string().refine(isUlisCellKey), value: z.string().max(30000),
  }).strict()).min(1).max(4),
});

export type PlanRevisionContext = z.infer<typeof planRevisionContextSchema>;
export type PlanRevision = z.infer<typeof planRevisionSchema>;

export function planRevisionLabel(check: ReviewCheck) {
  return reviewFieldLabels[reviewChecks[check].focus];
}
