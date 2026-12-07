import { z } from 'zod';
import type { DiagnosticPreparation } from './diagnostic-observation-preparation';
import type { InterviewStep } from './ppi-interview';

export const observationReportRoles = {
  teacher: 'Enseignant de la classe',
  aesh: 'AESH',
  family: 'Membre de la famille',
  team: 'Autre membre de l’équipe',
} as const;
const role = z.enum(['teacher', 'aesh', 'family', 'team']);
export type ObservationReportRole = z.infer<typeof role>;
export const observationRequestLimit = 6000;
export const observationReportLimit = 8000;

export const observationRequestDraftSchema = z.object({
  message: z.string().max(observationRequestLimit).optional(),
  role: role.optional(),
  note: z.string().max(30000).optional(),
}).strict();
export type ObservationRequestDraft = z.infer<typeof observationRequestDraftSchema>;

const reportAttribution: Record<ObservationReportRole, string> = {
  teacher: 'L’enseignant de la classe rapporte l’observation suivante.',
  aesh: 'L’AESH rapporte l’observation suivante.',
  family: 'Un membre de la famille rapporte l’observation suivante.',
  team: 'Un membre de l’équipe rapporte l’observation suivante.',
};

export function canRequestObservation(step: InterviewStep) {
  return !!(step.criterion || step.priorityReview || step.perspective || ['Point d’appui', 'Obstacle observé'].includes(step.label));
}

export function observationRequestMessage(input: { question: string; followUp?: string; preparation?: DiagnosticPreparation }) {
  const { question, followUp, preparation } = input;
  const focus = followUp?.trim() || preparation?.record.trim() || question.trim();
  return [
    'Bonjour,',
    'Pourrais-tu relever une situation de classe pour préparer le PPI de cet élève ?',
    '',
    'Situation à proposer · ' + (preparation?.task.trim() || '[activité à préciser]'),
    'Point à relever · ' + focus,
    ...(preparation?.comparison.trim() ? ['Conditions · ' + preparation.comparison.trim()] : []),
    '',
    'Merci d’indiquer ce que l’élève fait ou dit et, si une aide intervient, de préciser laquelle et à quel moment.',
  ].join('\n');
}

export function attributedObservation(role: ObservationReportRole, note: string) {
  return [reportAttribution[role], note.trim()].join('\n');
}
