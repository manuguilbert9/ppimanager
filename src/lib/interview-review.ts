export const reviewFields = ['strength', 'obstacle', 'need', 'objective', 'device', 'transfer', 'assessment'] as const;
export type ReviewField = typeof reviewFields[number];
export type ReviewFields = Record<ReviewField, string>;
export type ReviewSubmission = ReviewFields & { excerpted?: ReviewField[] };
export const reviewFieldLimit = 2500;
export const reviewExcerptMarker = '[…]';

export const reviewChecks = {
  need: {
    title: 'Relier l’obstacle au besoin',
    question: 'Dans cette situation, quelle condition permettrait à l’élève de reprendre ou de réussir la tâche ?',
    related: ['obstacle', 'need'],
    focus: 'need',
    source: 'Bruno Egron, Observer et évaluer l’élève en difficulté d’apprentissage, p. 2–3',
  },
  objective: {
    title: 'Préciser le geste attendu',
    question: 'Dans quelle tâche pourra-t-on voir l’élève mobiliser cette compétence, avec les aides prévues ?',
    related: ['strength', 'obstacle', 'need', 'objective', 'device', 'assessment'],
    focus: 'objective',
    source: 'Valérie Soavi, Référentiel d’aide à l’évaluation des potentialités et des besoins d’apprentissage, p. 3–4',
  },
  transfer: {
    title: 'Viser une même compétence dans les deux lieux',
    question: 'Quelle stratégie l’élève pourra-t-il réutiliser en classe et qui lui donnera l’aide prévue ?',
    related: ['objective', 'device', 'transfer'],
    focus: 'transfer',
    source: 'Valérie Soavi, Référentiel d’aide à l’évaluation des potentialités et des besoins d’apprentissage, p. 24',
  },
  assessment: {
    title: 'Préparer un bilan comparable',
    question: 'Quelle tâche, quelle aide autorisée et quel signe de progrès l’équipe regardera-t-elle à la date prévue ?',
    related: ['objective', 'assessment'],
    focus: 'assessment',
    source: 'Préconisations d’adaptations, p. 21 · Brasselet et al., Élaborer des projets, diapo 10',
  },
} as const satisfies Record<string, { title: string; question: string; related: readonly ReviewField[]; focus: ReviewField; source: string }>;

export type ReviewCheck = keyof typeof reviewChecks;
export const reviewCheckKeys = Object.keys(reviewChecks) as ReviewCheck[];

export const reviewFieldLabels: Record<ReviewField, string> = {
  strength: 'Point d’appui', obstacle: 'Obstacle observé', need: 'Besoin prioritaire', objective: 'Compétence visée',
  device: 'Action dans le dispositif', transfer: 'Transfert en classe', assessment: 'Évaluation',
};

export const priorityReviewPlanFields = ['objective', 'assessment', 'device', 'transfer'] as const;
export type PriorityReviewPlan = Pick<ReviewFields, typeof priorityReviewPlanFields[number]>;
export const priorityReviewPlanLabels: Record<keyof PriorityReviewPlan, string> = {
  objective: 'Compétence visée',
  assessment: 'Évaluation prévue',
  device: 'Action prévue en ULIS',
  transfer: 'Réutilisation prévue en classe',
};

export function hasReviewPair(check: ReviewCheck, present: (field: ReviewField) => boolean): boolean {
  if (check === 'transfer') return present('transfer') && (present('device') || present('objective'));
  if (check === 'objective') return present('objective') && reviewChecks.objective.related.some(field => field !== 'objective' && present(field));
  return reviewChecks[check].related.every(present);
}

export function extractReviewFields(fields: ReviewFields): ReviewSubmission {
  const excerpted = reviewFields.filter(field => fields[field].length > reviewFieldLimit);
  if (!excerpted.length) return fields;
  const shortened = { ...fields };
  const separator = '\n' + reviewExcerptMarker + '\n';
  const half = Math.floor((reviewFieldLimit - separator.length) / 2);
  for (const field of excerpted) {
    const text = fields[field];
    shortened[field] = text.slice(0, half).trimEnd() + separator + text.slice(-half).trimStart();
  }
  return { ...shortened, excerpted };
}

export interface ReviewSignal {
  check: ReviewCheck;
  observation: string;
  question: string;
  evidence: { field: ReviewField; quote: string }[];
}
