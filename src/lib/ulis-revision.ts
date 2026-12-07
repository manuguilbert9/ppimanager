import type { Student, UlisRevisionOrigin } from '@/types';
import { isUlisCellKey, isUlisDiagnosticDomain, revisionNumbers, withUlisChanges } from './ulis-template';
import { displaySchoolDate, normalizeSchoolDate } from './school-date';
import { classroomReviewExcerpt } from './interview-transfer';
import { nextRevisionObjectiveLimit, nextRevisionObservationLimit, nextRevisionRationaleLimit } from './interview-next-revision';

export interface PrepareUlisRevision {
  fromLineKey: string;
  expectedLatest: number;
  expectedReview: string;
  domain: string;
  date: string;
  observation?: string;
  need?: string;
  objective?: string;
  nextObjective?: string;
  rationale?: string;
  expectedObjective?: string;
  expectedAssessment?: string;
}

export interface CreatedUlisRevision {
  key: string;
  lineKey: string;
  origin: UlisRevisionOrigin;
  cells: Record<string, string>;
}

export function ulisRevisionDate(value: string) {
  const match = /^(\d{4})-\d{2}-\d{2}$/.exec(value);
  if (!match) return undefined;
  const year = Number(match[1]);
  return year >= 1900 && year <= 2200 ? normalizeSchoolDate(value) : undefined;
}

export function prepareUlisRevision(current: Record<string, string>, input: PrepareUlisRevision): CreatedUlisRevision {
  const latest = revisionNumbers({ ulis2018: current }).at(-1) ?? 1;
  if (latest !== input.expectedLatest) {
    throw new Error('Une révision a été ajoutée ailleurs. Actualisez le PPI avant de continuer.');
  }
  const line = /^revision([1-9]\d*)_plan_([1-3])_1$/.exec(input.fromLineKey);
  if (!line || !isUlisCellKey(input.fromLineKey) || latest >= Number.MAX_SAFE_INTEGER) {
    throw new Error('Cette ligne ne peut pas servir de point de départ.');
  }
  const prefix = input.fromLineKey.slice(0, -1);
  if (!input.expectedReview.trim() || current[prefix + '6'] !== input.expectedReview
    || (input.need !== undefined && current[prefix + '1'] !== input.need)
    || (input.objective !== undefined && current[prefix + '2'] !== input.objective)
    || (input.expectedObjective !== undefined && (current[prefix + '2'] ?? '') !== input.expectedObjective)
    || (input.expectedAssessment !== undefined && (current[prefix + '5'] ?? '') !== input.expectedAssessment)) {
    throw new Error('La priorité ou son bilan a été modifié. Actualisez le PPI avant de continuer.');
  }
  const date = ulisRevisionDate(input.date);
  if (!date) throw new Error('Indiquez une date valide pour la nouvelle révision.');
  if (!isUlisDiagnosticDomain(input.domain)) throw new Error('Sélectionnez le domaine de la nouvelle priorité.');

  const observation = input.observation?.trim();
  if (observation && observation.length > nextRevisionObservationLimit) throw new Error('Résumez l’observation récente en 2 000 caractères maximum.');
  const nextObjective = input.nextObjective?.trim();
  const copiedObjective = input.objective?.trim() ? input.objective : undefined;
  const rationale = input.rationale?.trim();
  if ((nextObjective && nextObjective.length > nextRevisionObjectiveLimit) || (rationale && rationale.length > nextRevisionRationaleLimit)) {
    throw new Error('Raccourcissez la nouvelle compétence ou le motif de la révision avant de l’enregistrer.');
  }
  if (copiedObjective && nextObjective) throw new Error('Choisissez une seule formulation de la compétence.');

  const key = 'revision' + (latest + 1);
  const lineKey = key + '_plan_1_1';
  const cells: Record<string, string> = { [key + '_date']: date };
  if (input.need?.trim()) cells[lineKey] = input.need;
  const objective = nextObjective || copiedObjective;
  if (objective) cells[key + '_plan_1_2'] = objective;
  const priorProjectDate = displaySchoolDate(current['revision' + line[1] + '_date']);
  const review = input.expectedReview.trim();
  const origin: UlisRevisionOrigin = {
    fromLineKey: input.fromLineKey, domain: input.domain, priorReview: review.length <= 1200
      ? review : classroomReviewExcerpt(review, 1200) ?? review.slice(0, 1200),
    ...(priorProjectDate ? { priorProjectDate } : {}),
    ...(rationale ? { rationale } : {}),
  };
  if (observation) origin.observation = observation;
  return { key, lineKey, origin, cells };
}

export function withUlisRevision(student: Student, revision: CreatedUlisRevision): Student {
  return {
    ...withUlisChanges(student, revision.cells),
    ulisRevisionOrigins: { ...student.ulisRevisionOrigins, [revision.key]: revision.origin },
  };
}
