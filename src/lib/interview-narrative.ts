import { z } from 'zod';
import { perspectiveQuestions } from './interview-perspectives';
import { diagnosticCriteria, diagnosticPositionPending, priorityCriterionDomain, priorityCriterionIds, type PriorityCriterion } from './ppi-diagnostic-criteria';

export const narrativeLabels = [
  'Point d’appui',
  'Obstacle observé',
  perspectiveQuestions.student.label,
  perspectiveQuestions.adults.label,
  'Hypothèse à vérifier',
  'Besoin prioritaire',
  'Compétence visée',
  'Action dans le dispositif',
  'Transfert en classe',
  'Évaluation',
] as const;

export type NarrativeLabel = typeof narrativeLabels[number];

export function isNarrativeLabel(label: string): label is NarrativeLabel {
  return narrativeLabels.some(candidate => candidate === label);
}

export interface NarrativeProposal {
  label: NarrativeLabel;
  text: string;
  evidence: string[];
}

export const MAX_NARRATIVE_LENGTH = 6000;

export function diagnosticNarrativePositions(criterion: PriorityCriterion) {
  return diagnosticCriteria[criterion].options.map(option => option.position).filter(position => !diagnosticPositionPending(position));
}

const narrativeEvidence = z.array(z.string().trim().min(12).max(2500)).min(1).max(4);
export const diagnosticNarrativeProposalSchema = z.object({
  criterion: z.enum(priorityCriterionIds),
  position: z.string().min(1).max(200),
  text: z.string().max(8000),
  evidence: narrativeEvidence,
}).strict();

export const diagnosticNarrativeInputSchema = z.object({
  narrative: z.string().trim().min(1).max(MAX_NARRATIVE_LENGTH),
  criteria: z.array(z.enum(priorityCriterionIds)).min(1).max(priorityCriterionIds.length)
    .refine(criteria => new Set(criteria).size === criteria.length && new Set(criteria.map(priorityCriterionDomain)).size === 1),
}).strict();
export type DiagnosticNarrativeInput = z.infer<typeof diagnosticNarrativeInputSchema>;
