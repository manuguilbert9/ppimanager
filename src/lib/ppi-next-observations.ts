import { readDiagnosticPreparation } from './diagnostic-observation-preparation';
import { draftStepsForReview } from './interview-draft-path';
import { pendingClassroomReview } from './interview-transfer';
import type { InterviewDraft } from './interview-draft';
import { diagnosticCells, diagnosticPositionPending, diagnosticSections } from './ppi-diagnostic-criteria';
import { diagnosticStep, projectLines } from './ppi-interview';
import { followUpSource, savedPriorityFollowUp, sameFollowUpSource, samePriorityFollowUp, type PriorityFollowUp } from './priority-follow-up';
import { readUlisCell } from './ulis-template';
import type { Student } from '@/types';

type ObservationItem = { key: string; label: string; detail: string; context: string };
export type NextObservation = ObservationItem & (
  | { kind: 'diagnostic' }
  | { kind: 'classroomReview' }
  | { kind: 'followUp'; preparation: PriorityFollowUp }
  | { kind: 'outdated'; needsReview: boolean; reviewKey: string }
);

export function nextObservations(student: Student, draft?: InterviewDraft | null): NextObservation[] {
  const resumedSteps = new Set(draft ? draftStepsForReview(student, draft).map(step => step.key) : []);
  const resumedPreparation = draft?.choice.mode === 'row' ? draft.choice.plannedObservation : undefined;
  const priority: NextObservation[] = projectLines(student).sort((a, b) => b.revision - a.revision).flatMap<NextObservation>(line => {
    const key = line.cells[0].key;
    const reviewKey = line.cells[5].key;
    const objective = readUlisCell(student, line.cells[1]).trim();
    const assessment = readUlisCell(student, line.cells[4]).trim();
    const pendingNote = pendingClassroomReview(readUlisCell(student, line.cells[5]))?.note;
    if (pendingNote !== undefined || (!line.reviewed && objective && assessment)) {
      return resumedSteps.has(reviewKey) ? [] : [{
        kind: 'classroomReview', key: reviewKey, label: objective || line.need || 'Observation en classe',
        detail: [assessment, pendingNote].filter(Boolean).join('\n') || 'La situation reste à observer.',
        context: line.title,
      }];
    }
    const saved = savedPriorityFollowUp(student, key);
    if (!saved) return [];
    const source = followUpSource(student, key);
    const item = { key, label: objective || 'Observation de suivi', detail: saved.task, context: line.title };
    if (!source || !sameFollowUpSource(source, saved.source)) {
      return [{ ...item, kind: 'outdated', needsReview: !source, reviewKey }];
    }
    if (resumedSteps.has(reviewKey) && samePriorityFollowUp(saved, resumedPreparation)) return [];
    return [{ ...item, kind: 'followUp', preparation: saved }];
  });
  const diagnostic = diagnosticSections.flatMap(section => section.ids.flatMap(criterion => {
    const step = diagnosticStep(criterion);
    const key = step.cell.key;
    const position = readUlisCell(student, diagnosticCells(criterion).position).trim();
    const preparation = readDiagnosticPreparation(student.ulisDiagnosticPreparations?.[criterion]);
    const pending = diagnosticPositionPending(position) || (!position && !!preparation);
    if (!pending || resumedSteps.has(key)) return [];
    return [{
      key, kind: 'diagnostic' as const, label: step.label, detail: preparation?.task || step.question,
      context: position || section.domain, prepared: !!preparation,
    }];
  }));
  return [...priority.filter(item => item.kind === 'classroomReview'), ...priority.filter(item => item.kind === 'followUp'), ...diagnostic.filter(item => item.prepared),
    ...diagnostic.filter(item => !item.prepared), ...priority.filter(item => item.kind === 'outdated')];
}
