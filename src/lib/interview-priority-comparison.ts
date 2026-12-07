import { z } from 'zod';
import type { Student } from '@/types';
import { diagnosticPositionPending, diagnosticCriteria } from './ppi-diagnostic-criteria';
import { diagnosticObservationsForPlan, interviewDomains } from './ppi-interview';
import { reusableObservationSchema, reusableObservationTextLimit } from './interview-observation-reuse';
import { readUlisCell } from './ulis-template';

export const priorityContextLimit = 1200;
export const priorityActivityLabel = 'Repère repris du choix de priorité';
export const priorityActivitySchema = z.string().trim().min(1).max(priorityContextLimit);

const domainEvidenceSchema = z.object({
  domain: z.string().refine(title => interviewDomains.some(domain => domain.title === title)),
  observations: z.array(reusableObservationSchema).min(1).max(8),
}).strict();

export const priorityComparisonSchema = z.object({
  domains: z.tuple([domainEvidenceSchema, domainEvidenceSchema]),
  context: z.string().trim().max(priorityContextLimit),
}).strict().refine(({ domains: [first, second] }) => first.domain !== second.domain);

export type PriorityComparison = z.infer<typeof priorityComparisonSchema>;
export type PriorityDomainEvidence = z.infer<typeof domainEvidenceSchema>;

export const priorityComparisonReplySchema = z.object({
  preferredDomain: z.string(),
  reason: z.string().trim().min(1).max(1000),
  question: z.string().trim().max(600),
  evidence: z.tuple([
    z.string().trim().min(1).max(320),
    z.string().trim().min(1).max(320),
  ]),
}).strict().refine(reply => !!reply.preferredDomain || !!reply.question);
export type PriorityComparisonReply = z.infer<typeof priorityComparisonReplySchema>;

export function priorityDomainEvidence(student: Student): PriorityDomainEvidence[] {
  return interviewDomains.flatMap(domain => {
    const observations = [
      { label: 'Point d’appui', text: readUlisCell(student, domain.success).trim().slice(0, reusableObservationTextLimit) },
      { label: 'Obstacle observé', text: readUlisCell(student, domain.difficulty).trim().slice(0, reusableObservationTextLimit) },
      ...diagnosticObservationsForPlan(student, domain.title)
        .filter(row => !diagnosticPositionPending(row.position))
        .map(row => ({ label: diagnosticCriteria[row.criterion].label + ' · ' + row.position, text: row.observation })),
    ].filter(observation => observation.text.trim());
    return observations.length ? [{ domain: domain.title, observations }] : [];
  });
}
