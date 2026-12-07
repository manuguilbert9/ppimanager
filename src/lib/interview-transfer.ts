import { z } from 'zod';
import { countingCriterionIds, diagnosticCriteria, diagnosticPositionPending } from './ppi-diagnostic-criteria';

export const countingClassroomTasks = {
  count: { label: 'Dire combien il y en a', prompt: 'Dans quelle activité de classe l’élève devra-t-il donner le total d’une collection ?' },
  give: { label: 'Préparer une quantité demandée', prompt: 'Dans quelle activité de classe l’élève devra-t-il préparer une quantité demandée ?' },
  compare: { label: 'Comparer deux collections', prompt: 'Dans quelle activité de classe l’élève devra-t-il comparer deux collections ?' },
  distribute: { label: 'Distribuer à plusieurs personnes ou groupes', prompt: 'Dans quelle activité de classe l’élève devra-t-il distribuer des objets ?' },
} as const;

export const countingTransferChoiceSchema = z.object({
  criterion: z.enum(countingCriterionIds),
  task: z.enum(['count', 'give', 'compare', 'distribute']),
}).strict();
export type CountingTransferChoice = z.infer<typeof countingTransferChoiceSchema>;
export const countingTransferTimingLimit = 200;
export const countingTransferTimingSchema = z.string().trim().min(1).max(countingTransferTimingLimit);

export const countingTransferSchema = countingTransferChoiceSchema.extend({
  observation: z.string().trim().min(1).max(1200),
  position: z.string().trim().min(1).max(200),
  timing: countingTransferTimingSchema.optional(),
}).refine(({ criterion, position }) => !diagnosticPositionPending(position) &&
  diagnosticCriteria[criterion].options.some(option => option.position === position));

export function formatCountingAssessment(assessment: string, timing: string) {
  const moment = timing.trim();
  return moment && assessment ? 'Moment prévu · ' + moment + '\n' + assessment : assessment;
}

export const transferPlanSourceSchema = z.object({
  objective: z.string().max(1200),
  device: z.string().max(1200),
}).strict();
export type TransferPlanSource = z.infer<typeof transferPlanSourceSchema>;

export const pupilChoiceTrialSchema = z.object({
  choice: z.string().trim().min(1).max(1200),
  adults: z.string().trim().max(1200),
}).strict();
export type PupilChoiceTrial = z.infer<typeof pupilChoiceTrialSchema>;

export const classroomEvidenceFields = {
  session: { label: 'Date ou séance (facultatif)', limit: 120 },
  task: { label: 'Situation en classe', limit: 700 },
  support: { label: 'Aides à disposition pendant la tâche', limit: 700 },
  supportUsed: { label: 'Aides utilisées et interventions', limit: 700 },
  observation: { label: 'Ce que l’élève a fait en classe', limit: 1800 },
  assessmentDifference: { label: 'Écart par rapport à ce qui était prévu', limit: 500 },
  pendingNote: { label: 'Situation à observer', limit: 700 },
} as const;

export const classroomAssessmentComparisons = {
  comparable: 'Tâche et conditions d’aide comparables',
  changed: 'Même geste évalué, dans des conditions différentes',
  other: 'Autre geste observé',
  unknown: 'Lien avec l’évaluation à préciser',
} as const;
export const classroomAssessmentComparisonSchema = z.enum(['comparable', 'changed', 'other', 'unknown']);
export type ClassroomAssessmentComparison = z.infer<typeof classroomAssessmentComparisonSchema>;
export const classroomAssessmentLimit = 1200;

export const maxClassroomObservations = 4;
const classroomStatus = z.enum(['observed', 'pending']);
const classroomObservationDraftSchema = z.object({
  session: z.string().max(classroomEvidenceFields.session.limit).optional(),
  task: z.string().max(classroomEvidenceFields.task.limit),
  support: z.string().max(classroomEvidenceFields.support.limit),
  supportUsed: z.string().max(30000).optional(),
  observation: z.string().max(30000),
  assessmentComparison: classroomAssessmentComparisonSchema.optional(),
  assessmentDifference: z.string().max(classroomEvidenceFields.assessmentDifference.limit).optional(),
}).strict();
export type ClassroomObservationDraft = z.infer<typeof classroomObservationDraftSchema>;

export const classroomEvidenceDraftSchema = classroomObservationDraftSchema.extend({
  status: classroomStatus,
  pendingNote: z.string().max(classroomEvidenceFields.pendingNote.limit),
  additional: z.array(classroomObservationDraftSchema).max(maxClassroomObservations - 1).optional(),
  assessmentReference: z.string().max(classroomAssessmentLimit).optional(),
});
export type ClassroomEvidenceDraft = z.infer<typeof classroomEvidenceDraftSchema>;

const classroomObservationSchema = z.object({
  session: z.string().trim().min(1).max(classroomEvidenceFields.session.limit).optional(),
  task: z.string().trim().min(1).max(classroomEvidenceFields.task.limit),
  support: z.string().trim().max(classroomEvidenceFields.support.limit),
  supportUsed: z.string().trim().max(classroomEvidenceFields.supportUsed.limit).optional(),
  observation: z.string().trim().min(1).max(classroomEvidenceFields.observation.limit),
  assessmentComparison: classroomAssessmentComparisonSchema.optional(),
  assessmentDifference: z.string().trim().min(1).max(classroomEvidenceFields.assessmentDifference.limit).optional(),
}).strict();
export type ClassroomObservation = z.infer<typeof classroomObservationSchema>;

export const classroomEvidenceSchema = z.discriminatedUnion('status', [
  classroomObservationSchema.extend({
    status: z.literal('observed'),
    additional: z.array(classroomObservationSchema).min(1).max(maxClassroomObservations - 1).optional(),
    assessmentReference: z.string().trim().min(1).max(classroomAssessmentLimit).optional(),
  }),
  z.object({ status: z.literal('pending'), pendingNote: z.string().trim().max(classroomEvidenceFields.pendingNote.limit) }).strict(),
]).refine(evidence => {
  if (evidence.status === 'pending') return true;
  const rows = [evidence, ...(evidence.additional ?? [])];
  return !!evidence.assessmentReference === rows.some(row => !!row.assessmentComparison) && rows.every(row =>
    !!row.assessmentDifference === assessmentDifferenceRequired(row.assessmentComparison));
});
export type ClassroomEvidence = z.infer<typeof classroomEvidenceSchema>;

export function assessmentDifferenceRequired(comparison?: ClassroomAssessmentComparison) {
  return comparison === 'changed' || comparison === 'other';
}

export function newClassroomObservation(): ClassroomObservationDraft {
  return { task: '', support: '', supportUsed: '', observation: '' };
}

export function newClassroomEvidenceDraft(): ClassroomEvidenceDraft {
  return { status: 'observed', ...newClassroomObservation(), pendingNote: '' };
}

function observationFromDraft({ session, task, support, supportUsed, observation, assessmentComparison, assessmentDifference }: ClassroomObservationDraft) {
  return { task, support, observation, ...(session?.trim() ? { session } : {}),
    ...(supportUsed !== undefined ? { supportUsed } : {}),
    ...(assessmentComparison ? { assessmentComparison } : {}),
    ...(assessmentDifferenceRequired(assessmentComparison) && assessmentDifference?.trim() ? { assessmentDifference } : {}) };
}

export function classroomEvidenceFromDraft(draft: ClassroomEvidenceDraft) {
  return classroomEvidenceSchema.safeParse(draft.status === 'observed'
    ? { status: draft.status, ...observationFromDraft(draft),
      ...(draft.assessmentReference?.trim() && [draft, ...(draft.additional ?? [])].some(row => row.assessmentComparison)
        ? { assessmentReference: draft.assessmentReference } : {}),
      ...(draft.additional?.length ? { additional: draft.additional.map(observationFromDraft) } : {}) }
    : { status: draft.status, pendingNote: draft.pendingNote }).data;
}

const classroomHeading = 'En classe de référence';
const classroomPending = 'La situation reste à observer.';
export const classroomHistoryHeading = 'Éléments consignés avant le relevé de classe';

export function pendingClassroomReview(review: string) {
  const [heading, status, ...rest] = review.trim().split(/\r?\n/);
  if (heading !== classroomHeading || status !== classroomPending) return undefined;
  const contents = rest.join('\n').trimStart();
  if (/(?:^|\n\n)Observation de suivi\n/.test(contents)) return undefined;
  const details = contents.search(/(?:^|\n\n)(?=Précisions\n|Synthèse et suite proposée\n|Éléments consignés avant le relevé de classe\n)/u);
  if (details < 0) return { note: contents.trim(), previous: '' };
  const previous = contents.slice(details).trim().replace(/(^|\n\n)Éléments consignés avant le relevé de classe\n/gu, '$1');
  return { note: contents.slice(0, details).trim(), previous };
}

export function formatClassroomEvidence(evidence: ClassroomEvidence) {
  const heading = classroomHeading;
  if (evidence.status === 'pending') {
    return [heading, classroomPending, evidence.pendingNote].filter(Boolean).join('\n');
  }
  const record = evidence.additional?.length || evidence.assessmentReference
    ? [heading, ...[evidence, ...(evidence.additional ?? [])].map((observation, index) =>
      ['Relevé de classe ' + (index + 1), formatClassroomObservation(observation)].join('\n'))].join('\n\n')
    : [heading, formatClassroomObservation(evidence)].join('\n');
  return evidence.assessmentReference ? record + '\n\nÉvaluation prévue lors du relevé\n' + evidence.assessmentReference : record;
}

function formatClassroomObservation(value: ClassroomObservation) {
  const support = value.supportUsed === undefined
    ? [value.support ? 'Aide · ' + value.support : 'Aide non précisée.']
    : [
      value.support ? 'Aides à disposition · ' + value.support : 'Aides à disposition non renseignées.',
      value.supportUsed ? 'Aides utilisées et interventions · ' + value.supportUsed : 'Utilisation des aides non renseignée.',
    ];
  return [value.session && 'Date ou séance · ' + value.session, 'Situation · ' + value.task, ...support,
    'Observation · ' + value.observation,
    value.assessmentComparison && 'Lien avec l’évaluation prévue · ' + classroomAssessmentComparisons[value.assessmentComparison],
    value.assessmentDifference && 'Écart relevé · ' + value.assessmentDifference].filter(Boolean).join('\n');
}

export function classroomReviewExcerpt(text: string, limit: number) {
  const heading = 'En classe de référence\n\n';
  if (!text.startsWith(heading + 'Relevé de classe 1\n')) return undefined;
  const blocks = text.slice(heading.length).split(/\n\n(?=Relevé de classe \d+\n|Évaluation prévue lors du relevé\n|Synthèse et suite proposée\n|Observation de suivi\n|Précisions\n|Éléments consignés avant le relevé de classe\n)/u);
  if (blocks.length < 2 || limit < heading.length + blocks.length * 120) return undefined;
  let remaining = limit - heading.length - (blocks.length - 1) * 2;
  const excerpts = blocks.map((block, index) => {
    const budget = Math.floor(remaining / (blocks.length - index));
    const parts = block.split(/\n(?=Situation · |Aide |Aides |Utilisation des aides |Observation · |Lien avec l’évaluation prévue · |Écart relevé · )/u);
    const allowance = Math.floor((budget - (parts.length - 1)) / parts.length);
    const excerpt = block.length <= budget ? block : parts.map(part =>
      part.length <= allowance ? part : part.slice(0, allowance - 1).trimEnd() + '…').join('\n');
    remaining -= excerpt.length;
    return excerpt;
  });
  return heading + excerpts.join('\n\n');
}
