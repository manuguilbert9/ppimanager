import { z } from 'zod';

export const reusableObservationLabels = ['Point d’appui', 'Obstacle observé', 'Besoin prioritaire', 'Compétence visée'] as const;
export const reusableObservationLimit = 10;
export const reusableObservationTextLimit = 1200;

export const reusableObservationSchema = z.object({
  label: z.string().trim().min(1).max(240),
  text: z.string().trim().min(1).max(reusableObservationTextLimit),
}).strict();
export type ReusableObservation = z.infer<typeof reusableObservationSchema>;

export const observationEvidenceSchema = z.array(z.string().trim().min(12).max(400)).max(4);

export function normalizeObservationQuote(text: string) {
  return text.replace(/\s+/gu, ' ').trim().normalize('NFC');
}

export function canReuseObservations(label: string) {
  return reusableObservationLabels.some(candidate => candidate === label);
}
