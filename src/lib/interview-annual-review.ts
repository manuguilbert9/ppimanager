import { reusableObservationLimit, reusableObservationTextLimit } from './interview-observation-reuse';
import { followUpExcerpt, followUpObservationLabel } from './priority-follow-up';

export const annualReviewFields = [
  'outilsEvaluation', 'bilan_1_1', 'bilan_1_2', 'bilan_2_1', 'bilan_2_2', 'perspectivesScolarisation',
] as const;
export type AnnualReviewField = typeof annualReviewFields[number];

export const annualReviewLabels: Record<AnnualReviewField, string> = {
  outilsEvaluation: 'Outils d’évaluation utilisés',
  bilan_1_1: 'Attitudes, comportements · Analyse',
  bilan_1_2: 'Attitudes, comportements · Régulation',
  bilan_2_1: 'Savoirs et compétences · Analyse',
  bilan_2_2: 'Savoirs et compétences · Régulation',
  perspectivesScolarisation: 'Perspectives à articuler avec la définition du projet individualisé',
};

export const annualRegulationAnalysis: Partial<Record<AnnualReviewField, {
  key: 'bilan_1_1' | 'bilan_2_1';
  label: string;
}>> = {
  bilan_1_2: { key: 'bilan_1_1', label: 'Analyse annuelle validée · Attitudes et comportements' },
  bilan_2_2: { key: 'bilan_2_1', label: 'Analyse annuelle validée · Savoirs et compétences' },
};

export function isAnnualReviewField(key: string): key is AnnualReviewField {
  return annualReviewFields.some(field => field === key);
}

export interface AnnualReviewSource {
  key: string;
  kind: 'analysis' | 'priority';
  label: string;
  text: string;
  expected: Record<string, string>;
  earlier: boolean;
  classroomPending?: true;
}

export function defaultAnnualReviewSources(sources: AnnualReviewSource[]) {
  return sources.filter(source => !source.earlier && !source.classroomPending).slice(0, reusableObservationLimit);
}

export function annualPriorityReviewExcerpt(review: string) {
  const text = review.trim();
  const cutoff = reusableObservationTextLimit;
  const followUpStart = text.lastIndexOf('\n\n' + followUpObservationLabel + '\n');
  if (text.length <= cutoff || followUpStart < 1) return followUpExcerpt(text, cutoff);

  const previous = text.slice(0, followUpStart).trimEnd();
  const latest = text.slice(followUpStart + 2);
  const separator = '\n\n';
  const available = cutoff - separator.length;
  const latestShare = Math.min(latest.length, Math.floor(available * 2 / 3));
  const previousShare = Math.min(previous.length, available - latestShare);
  return followUpExcerpt(previous, previousShare) + separator + followUpExcerpt(latest, available - previousShare);
}
