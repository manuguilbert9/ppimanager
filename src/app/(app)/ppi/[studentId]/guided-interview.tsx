'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { saveInterviewDraft, type InterviewDraftRead } from '@/lib/interview-draft-repository';
import type { SaveDiagnosticPreparation } from '@/lib/diagnostic-observation-preparation';
import type { InterviewDraft, InterviewPathChoice, NarrativeDraft, QuestionDraft } from '@/lib/interview-draft';
import { hasQuestionWork, interviewDraftQuestions, interviewPathSteps, isInterviewDraftComplete, plannedObservationForStep, planRevisionForStep, reopensInterviewStep, resolveInterviewPath, resolveInterviewRow, targetsDiagnostic, type InterviewPath as Path,
  type InitialInterviewChoice, type InterviewResumeTarget, type RowChoice } from '@/lib/interview-draft-path';
import { isNarrativeLabel, MAX_NARRATIVE_LENGTH } from '@/lib/interview-narrative';
import { initialCompleteInterviewChoice } from '@/lib/interview-complete';
import { CompleteInterviewSetup } from './complete-interview-setup';
import type { DocumentFinding } from '@/lib/interview-documents';
import { InterviewDocumentPreparation } from './interview-document-preparation';
import { InterviewDocumentFindings } from './interview-document-findings';
import { InterviewPlanReview } from './interview-plan-review';
import { InterviewPriorityComparison } from './interview-priority-comparison';
import { priorityActivityLabel, priorityDomainEvidence } from '@/lib/interview-priority-comparison';
import { revisionPlanFields } from '@/lib/interview-revision-plan';
import { InterviewNarrative } from './interview-narrative';
import { Button } from '@/components/ui/button';
import { annualReviewSources, annualReviewSteps, diagnosticObservationsForPlan, domainDiagnosticSteps, interviewDomains, isStepFilled,
  observationSteps, observationsToReuse, pedagogicalContext, planContext, previousRevisionContext, priorityPerspectiveSteps, priorityReviewPlan,
  prioritySteps, projectLines, recommendedDomain, recommendedLineIndex, reviewSteps, rowSteps, stepSummary, transferSourceForPlan } from '@/lib/ppi-interview';
import { isAnnualReviewField } from '@/lib/interview-annual-review';
import { classroomHistoryHeading, pendingClassroomReview } from '@/lib/interview-transfer';
import { countingCriterionIds, diagnosticCells, diagnosticCriteria, diagnosticPositionPending, diagnosticSections, isPriorityCriterion, priorityCriterionDomain, priorityCriterionIds,
  type DiagnosticDomain } from '@/lib/ppi-diagnostic-criteria';
import { getUlisTables, priorityLineForPerspective, readUlisCell, revisionNumbers, ulisPages, type UlisPriorityAssignment } from '@/lib/ulis-template';
import { withUlisRevision, type CreatedUlisRevision, type PrepareUlisRevision } from '@/lib/ulis-revision';
import type { Student } from '@/types';
import { InterviewQuestion } from './interview-question';
import { InterviewNextRevision } from './interview-next-revision';
import { InterviewDeferred } from './interview-deferred';
import { PriorityFollowUpEditor } from './priority-follow-up-editor';
import { currentPriorityFollowUp, followUpExcerpt, followUpKeys, followUpObservationLabel, followUpObservationQuestion, samePriorityFollowUp,
  type PriorityFollowUp, type RecordPriorityFollowUp, type SavePriorityFollowUp } from '@/lib/priority-follow-up';

export function GuidedInterview({ student, draftRead, onReloadDraft, onSave, onCreateRevision, onSaveDiagnosticPreparation, onSaveFollowUp, onRecordFollowUp, onClose, onReviewBeforeExport,
  initialChoice, initialResume, closeLabel = 'Revenir à la trame ULIS' }: {
  student: Student;
  draftRead: InterviewDraftRead;
  onReloadDraft: () => void;
  onSave: (changes: Record<string, string>, onlyEmpty?: boolean, priority?: UlisPriorityAssignment, expected?: Record<string, string>) => Promise<void>;
  onCreateRevision: (input: PrepareUlisRevision) => Promise<CreatedUlisRevision>;
  onSaveDiagnosticPreparation: SaveDiagnosticPreparation;
  onSaveFollowUp: SavePriorityFollowUp;
  onRecordFollowUp: RecordPriorityFollowUp;
  onClose: () => void;
  onReviewBeforeExport?: () => void;
  initialChoice?: InitialInterviewChoice;
  initialResume?: InterviewResumeTarget;
  closeLabel?: string;
}) {
  const lines = projectLines(student);
  const [mode, setMode] = useState<InterviewPathChoice['mode']>('complete');
  const [completeChoice, setCompleteChoice] = useState(() => initialCompleteInterviewChoice(student));
  const [diagnosticDomain, setDiagnosticDomain] = useState<DiagnosticDomain>('Lecture');
  const [chosenDomains, setChosenDomains] = useState<Record<string, { domain: string; priorityActivity?: string }>>({});
  const [comparing, setComparing] = useState(false);
  const [lineIndex, setLineIndex] = useState(() => recommendedLineIndex(lines));
  const [pageNumber, setPageNumber] = useState(2);
  const [tableIndex, setTableIndex] = useState(0);
  const [rowIndex, setRowIndex] = useState(0);
  const [path, setPath] = useState<Path | null>(null);
  const [narrating, setNarrating] = useState(false);
  const [narrative, setNarrative] = useState('');
  const [narrativeDraft, setNarrativeDraft] = useState<NarrativeDraft>();
  const [deferred, setDeferred] = useState<string[]>([]);
  const [waitingAnswers, setWaitingAnswers] = useState<Record<string, QuestionDraft>>({});
  // Keep the revision from the opening of the path for the draft write transaction.
  const [openedDraft, setOpenedDraft] = useState<InterviewDraft | null>();
  const [resumingDraft, setResumingDraft] = useState(false);
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftStatus, setDraftStatus] = useState('');
  const [choosingPath, setChoosingPath] = useState(false);
  const [preparingDocuments, setPreparingDocuments] = useState(false);
  const [documentFindings, setDocumentFindings] = useState<DocumentFinding[]>([]);
  const sectionHeading = useRef<HTMLHeadingElement>(null);
  const initialChoiceOpened = useRef(false);
  const draftLoading = draftRead.status === 'loading';
  const draftReadError = draftRead.status === 'error';
  const latestDraft = draftRead.status === 'ready' ? draftRead.draft : null;
  const savedDraft = path && openedDraft !== undefined ? openedDraft : latestDraft;
  const draftComplete = !path && !!savedDraft && isInterviewDraftComplete(student, savedDraft);
  const showSavedDraft = !!savedDraft && !choosingPath;
  const page = ulisPages[pageNumber - 1];
  const tables = getUlisTables(page, student);
  const table = tables[tableIndex];
  const line = lines[lineIndex];
  const lineKey = line.cells[0].key;
  const selectedDomain = chosenDomains[lineKey];
  const domainTitle = selectedDomain?.domain ?? line.domain ?? (line.occupied ? '' : recommendedDomain(student).title);
  const domain = interviewDomains.find(d => d.title === domainTitle);
  const priorityCandidates = mode === 'priority' || mode === 'diagnostic' ? priorityDomainEvidence(student) : [];
  const diagnosticSection = diagnosticSections.find(section => section.domain === diagnosticDomain)!;
  const completePath = mode === 'complete' && !path ? resolveInterviewPath(student, completeChoice) : undefined;
  const steps = mode === 'complete' ? completePath?.steps ?? []
    : mode === 'priority' ? (domain ? prioritySteps(domain, line.cells) : [])
    : mode === 'review' ? reviewSteps(line.cells) : mode === 'diagnostic' ? domainDiagnosticSteps(diagnosticDomain)
      : mode === 'annual' ? annualReviewSteps() : rowSteps(pageNumber, table, rowIndex);
  const topic = mode === 'complete' ? 'PPI complet' : mode === 'priority' ? domainTitle : mode === 'review' ? 'Bilan · ' + line.title
    : mode === 'diagnostic' ? diagnosticSection.title : mode === 'annual' ? 'Bilan annuel' : table.title + ' · ' + table.rows[rowIndex].label;
  const remaining = steps.filter(s => !isStepFilled(student, s));
  const narrativeLabels = remaining.map(s => s.label).filter(isNarrativeLabel);
  const diagnosticNarrativeCriteria = mode === 'diagnostic' && diagnosticDomain !== 'Langage oral'
    ? priorityCriterionIds.filter(criterion => {
      if (priorityCriterionDomain(criterion) !== diagnosticDomain) return false;
      const { observation, position } = diagnosticCells(criterion);
      return !readUlisCell(student, observation).trim() && !readUlisCell(student, position).trim();
    }) : undefined;
  const activeSteps = path ? interviewPathSteps(path) : [];
  const missingSteps = activeSteps.filter(step => !isStepFilled(student, step)
    || (!!path && !path.targetAnswered && reopensInterviewStep(student, path.choice, step)));
  const reportedSteps = missingSteps.filter(s => deferred.includes(s.cell.key));
  const observationsPending = reportedSteps.some(step => path?.choice.mode === 'complete' || !step.optional || !!step.criterion);
  const unreportedSteps = missingSteps.filter(step => !deferred.includes(step.cell.key));
  const current = unreportedSteps.find(step => step.cell.key === path?.focusKey) ?? unreportedSteps[0];
  const sections = path?.sections;
  const activeSectionIndex = current && sections ? sections.findIndex(section => section.steps.includes(current)) : -1;
  const activeSection = sections?.[activeSectionIndex];
  const sectionPending = activeSection ? unreportedSteps.filter(step => activeSection.steps.includes(step)) : [];
  const missingKeys = path?.sections && new Set(missingSteps.map(step => step.cell.key));
  const annualField = current && isAnnualReviewField(current.cell.key) ? current.cell.key : undefined;
  const annualSources = annualField ? annualReviewSources(student, lines, annualField) : undefined;
  const savedDiagnosticSteps = path?.choice.mode === 'diagnostic' ? activeSteps.filter(step => isStepFilled(student, step)) : [];
  const pendingDiagnosticSteps = savedDiagnosticSteps.filter(step =>
    step.positionCell && diagnosticPositionPending(readUlisCell(student, step.positionCell)));
  const completedDiagnostic = path?.choice.mode === 'diagnostic' && savedDiagnosticSteps.length > pendingDiagnosticSteps.length
    ? path.choice.domain : undefined;
  const latestRevision = lines.at(-1)?.revision;
  const diagnosticPriorityIndex = completedDiagnostic ? lines.findIndex(candidate => candidate.revision === latestRevision &&
    candidate.inProgress && candidate.domain === completedDiagnostic) : -1;
  const availablePriorityIndex = completedDiagnostic ? lines.findIndex(candidate => candidate.revision === latestRevision &&
    !candidate.occupied && !candidate.domain) : -1;
  const rowKey = path?.choice.mode === 'row' ? path.choice.rowKey : undefined;
  const sectionPriority = path?.choice.mode === 'complete'
    ? path.choice.priorities.find(priority => priority.lineKey === activeSection?.lineKey) : undefined;
  const relatedLine = path?.choice.mode === 'complete'
    ? lines.find(candidate => candidate.cells[0].key === sectionPriority?.lineKey)
    : rowKey ? lines.find(candidate => candidate.cells[0].key === (priorityLineForPerspective(rowKey) ?? rowKey))
    : path?.choice.mode === 'diagnostic' || path?.choice.mode === 'annual' ? undefined : line;
  const reviewedLine = activeSteps.some(step => step.priorityReview) ? relatedLine : undefined;
  const selectedReview = reviewedLine ? readUlisCell(student, reviewedLine.cells[5]) : '';
  const pendingClassroom = pendingClassroomReview(selectedReview);
  const classroomReview = path?.choice.mode === 'row' && path.choice.classroomReview;
  const criterion = current?.criterion;
  const priorityActivity = path?.choice.mode === 'priority' ? path.choice.priorityActivity : undefined;
  const activityForQuestion = current?.planField === 'need' || current?.planField === 'objective' ? priorityActivity : undefined;
  const freshDiagnostic = !!(path && current && targetsDiagnostic(path.choice, current) && isStepFilled(student, current));
  const planRevision = path && current ? planRevisionForStep(path.choice, current) : undefined;
  const plannedObservation = path && current ? plannedObservationForStep(path.choice, current) : undefined;
  const plannedChoice = plannedObservation && path?.choice.mode === 'row' ? path.choice : undefined;
  const updatedPreparation = plannedObservation && rowKey ? currentPriorityFollowUp(student, rowKey) : undefined;
  const plannedObservationChanged = !!plannedObservation && !samePriorityFollowUp(plannedObservation, updatedPreparation);
  const questionStep = plannedObservation && current ? {
    ...current, label: followUpObservationLabel, question: followUpObservationQuestion, priorityReview: false,
    guidance: 'Décrivez la tâche, les aides réellement utilisées et le geste de l’élève. Indiquez la date ou la séance si vous la connaissez.',
  } : activityForQuestion && current ? {
    ...current, question: current.planField === 'need'
      ? 'Dans l’activité retenue, de quoi l’élève a-t-il besoin pour franchir l’obstacle observé ?'
      : 'Quel geste précis l’élève apprendra-t-il à réaliser dans cette activité ?',
  } : current;
  const revisionChoice = planRevision && path?.choice.mode === 'row' ? path.choice : undefined;
  const revisionChanged = !!planRevision?.expected.some(({ key, value }) => readUlisCell(student, { key }) !== value);
  const diagnosticDomainForPath = path?.choice.mode === 'diagnostic' ? path.choice.domain
    : path?.choice.mode === 'row' && criterion
      ? diagnosticSections.find(section => section.ids.includes(criterion))?.domain : activeSection?.domain;
  const linkedDomain = path?.choice.mode !== 'priority' &&
    interviewDomains.find(candidate => candidate.title === (diagnosticDomainForPath ?? relatedLine?.domain) || candidate.success.key === rowKey);
  const planDomain = path?.choice.mode === 'priority' ? path.choice.domain : sectionPriority?.domain ?? relatedLine?.domain;
  const savedCriterion = relatedLine?.domain === planDomain ? relatedLine?.priorityCriterion : undefined;
  const priorityCriterion = savedCriterion ?? (path?.choice.mode === 'priority' ? path.choice.priorityCriterion : sectionPriority?.priorityCriterion);
  const domainObservations = (current?.planField || (current?.priorityReview && priorityCriterion)) && planDomain
    ? diagnosticObservationsForPlan(student, planDomain) : [];
  const diagnosticObservations = priorityCriterion ? domainObservations.filter(item => item.criterion === priorityCriterion) : domainObservations;
  const criterionChoices = current?.planField === 'need' && (path?.choice.mode === 'priority' || sectionPriority) && !savedCriterion
    ? domainObservations.flatMap(item => isPriorityCriterion(item.criterion) && !diagnosticPositionPending(item.position)
      ? [{ ...item, criterion: item.criterion }] : [])
    : [];
  const selectedCriterionCells = (current?.planField === 'need' || current?.planField === 'objective') && priorityCriterion
    ? diagnosticCells(priorityCriterion) : undefined;
  const perspectiveSteps = relatedLine ? priorityPerspectiveSteps(relatedLine.cells[0].key) : [];
  const collectedPerspectives = current?.planField === 'need' || current?.planField === 'transfer' || current?.perspective === 'adults'
    ? perspectiveSteps.flatMap(step => {
      const text = readUlisCell(student, step.cell).trim();
      return text && step.cell.key !== current.cell.key ? [{ label: step.label, text }] : [];
    }) : undefined;
  const pupilChoice = current?.planField === 'transfer' && perspectiveSteps.find(step => step.perspective === 'student');
  const choice = pupilChoice ? readUlisCell(student, pupilChoice.cell).trim() : '';
  const adultNotes = perspectiveSteps.find(step => step.perspective === 'adults');
  const pupilChoiceTrial = !planRevision && choice && relatedLine ? {
    source: { choice, adults: adultNotes ? readUlisCell(student, adultNotes.cell).trim() : '' },
    expected: Object.fromEntries(perspectiveSteps.map(step => [step.cell.key, readUlisCell(student, step.cell)])),
    assessment: readUlisCell(student, relatedLine.cells[4]),
  } : undefined;
  const countingTransfer = !planRevision && current?.planField === 'transfer' && relatedLine && planDomain === 'Nombres et calcul' ? {
    findings: countingCriterionIds.flatMap(criterion => {
      const finding = diagnosticObservations.find(item => item.criterion === criterion);
      if (!finding || diagnosticPositionPending(finding.position)) return [];
      const { observation, position } = diagnosticCells(criterion);
      return [{ ...finding, criterion, expected: {
        [observation.key]: readUlisCell(student, observation), [position.key]: readUlisCell(student, position),
      } }];
    }),
    assessment: readUlisCell(student, relatedLine.cells[4]),
  } : undefined;
  const additionalSteps = [
    ...(linkedDomain ? [...observationSteps(linkedDomain), ...domainDiagnosticSteps(linkedDomain.title)] : []),
    ...perspectiveSteps,
  ];
  const scopedSteps = activeSection?.steps ?? path?.steps;
  const contextSteps = scopedSteps && [...additionalSteps.filter(step => !scopedSteps.some(s => s.cell.key === step.cell.key)), ...scopedSteps];
  const reusableObservations = current && contextSteps ? observationsToReuse(student, current, contextSteps, priorityCriterion) : undefined;
  const previousContext = relatedLine && path ? previousRevisionContext(student, relatedLine, lines) : '';
  const reviewPlan = current?.priorityReview && relatedLine ? priorityReviewPlan(student, relatedLine.cells) : undefined;
  const revisionPlanCells = { device: line.cells[2], transfer: line.cells[3], assessment: line.cells[4] };
  const revisionPlanFieldsFromStudent = {
    objective: readUlisCell(student, line.cells[1]), device: readUlisCell(student, revisionPlanCells.device),
    transfer: readUlisCell(student, revisionPlanCells.transfer), assessment: readUlisCell(student, revisionPlanCells.assessment),
  };
  const revisionPlan = path?.choice.mode === 'priority' && !line.reviewed && revisionPlanFieldsFromStudent.objective.trim() &&
    revisionPlanFields.some(field => !revisionPlanFieldsFromStudent[field].trim()) &&
    !Object.values(revisionPlanCells).some(cell => cell.key !== current?.cell.key && waitingAnswers[cell.key] && !waitingAnswers[cell.key].revisionPlan)
    ? {
      domain: path.choice.domain,
      priorityCriterion,
      fields: revisionPlanFieldsFromStudent,
      expected: Object.fromEntries(line.cells.slice(1).map(cell => [cell.key, readUlisCell(student, cell)])),
    } : undefined;
  const transferSource = current?.planField === 'transfer' && relatedLine ? transferSourceForPlan(student, relatedLine.cells) : undefined;
  const reviewBaseline = current?.priorityReview && priorityCriterion ? diagnosticObservations.map(item =>
    'Diagnostic d’entrée · ' + diagnosticCriteria[item.criterion].label + ' — ' + item.observation)
    : current?.priorityReview && linkedDomain ? observationSteps(linkedDomain).flatMap(step => {
    const text = readUlisCell(student, step.cell).trim();
    return text ? ['Diagnostic d’entrée · ' + step.label + ' — ' + text.slice(0, 1000)] : [];
  }) : [];
  const reviewPerspectives = current?.priorityReview ? perspectiveSteps.flatMap(step => {
    const text = readUlisCell(student, step.cell).trim();
    return text ? ['Propos recueillis au cours de cette priorité · ' + step.label + ' — ' + text.slice(0, 1000)] : [];
  }) : [];
  const pendingClassroomContext = classroomReview && pendingClassroom?.previous
    ? classroomHistoryHeading + '\n' + followUpExcerpt(pendingClassroom.previous, 1200) : '';
  const context = (current?.priorityReview ? [pendingClassroomContext, previousContext, ...reviewBaseline, ...reviewPerspectives] : path ? [
    path.choice.mode === 'review' ? planContext(student, line.cells) : previousContext,
    (previousContext || linkedDomain) ? 'Les rubriques Point d’appui et Obstacle observé proviennent du diagnostic d’entrée.' : '',
    contextSteps && pedagogicalContext(student, contextSteps.filter(step =>
      (!diagnosticObservations.length || !step.criterion) && (!transferSource || !['objective', 'ulis'].includes(step.planField ?? '')))),
  ] : []).filter(Boolean).join('\n').slice(0, 8500);
  const screen = !path ? draftLoading ? 'loading' : showSavedDraft ? 'draft' : 'choice'
    : narrating ? 'narrative' : current ? 'question' : 'summary';
  useEffect(() => { if (!preparingDocuments) sectionHeading.current?.focus(); }, [screen, preparingDocuments]);
  const preservesOtherDraft = !!savedDraft && !resumingDraft;

  const activateRow = useCallback((choice: RowChoice) => {
    initialChoiceOpened.current = true;
    const row = resolveInterviewRow(student, choice);
    if (!row) {
      setDraftStatus('Cette rubrique n’est plus disponible.');
      return false;
    }
    setPageNumber(row.pageNumber);
    setTableIndex(row.tableIndex);
    setRowIndex(row.rowIndex);
    setMode('row');
    setOpenedDraft(previous => previous === undefined ? latestDraft : previous);
    setPath(row.path);
    return true;
  }, [latestDraft, student]);
  const openSelectedChoice = useCallback(() => {
    if (initialChoice?.mode === 'row') activateRow(initialChoice);
    else if (initialChoice?.mode === 'annual') {
      initialChoiceOpened.current = true;
      setMode('annual');
      setOpenedDraft(latestDraft);
      setPath(resolveInterviewPath(student, initialChoice) ?? null);
    }
  }, [activateRow, initialChoice, latestDraft, student]);

  const selectStyle = 'mt-1 block min-h-11 w-full min-w-0 rounded-md border bg-background p-2 text-base';

  function canLeave(hasAnswer = false) {
    return (!hasAnswer && !Object.keys(waitingAnswers).length)
      || window.confirm('Quitter ce parcours ? Pour conserver les réponses en cours, vous pouvez enregistrer le brouillon.');
  }

  function reset(hasAnswer = false) {
    if (!canLeave(hasAnswer)) return;
    setPath(null);
    setDeferred([]);
    setWaitingAnswers({});
    setNarrative('');
    setNarrativeDraft(undefined);
    setNarrating(false);
    setResumingDraft(false);
    setOpenedDraft(undefined);
  }

  function prepareDiagnosticPriority(title: DiagnosticDomain, index: number) {
    const domain = interviewDomains.find(candidate => candidate.title === title);
    if (!domain) return;
    const cells = lines[index].cells;
    setMode('priority');
    setLineIndex(index);
    setChosenDomains(current => ({ ...current, [cells[0].key]: { domain: title } }));
    setPath({ topic: title, steps: prioritySteps(domain, cells), choice: { mode: 'priority', domain: title, lineKey: cells[0].key } });
    setNarrative('');
    setNarrating(false);
    setResumingDraft(false);
  }

  function startReview() {
    if (!canLeave()) return;
    setMode('review');
    setPath({ topic: 'Bilan · ' + line.title, steps: reviewSteps(line.cells), choice: { mode: 'review', lineKey: line.cells[0].key } });
    setDeferred([]);
    setWaitingAnswers({});
    setNarrative('');
    setNarrating(false);
    setResumingDraft(false);
  }

  function startPlannedObservation(key: string, preparation: PriorityFollowUp) {
    const keys = followUpKeys(key);
    if (!keys || !canLeave() || !activateRow({
      mode: 'row', pageNumber: 7, rowKey: key, cellKey: keys.review, plannedObservation: preparation,
    })) return;
    setDeferred([]);
    setWaitingAnswers({});
    setNarrative('');
    setResumingDraft(false);
  }

  function startNextRevision(revision: CreatedUlisRevision) {
    const updatedLines = projectLines(withUlisRevision(student, revision));
    const index = updatedLines.findIndex(candidate => candidate.cells[0].key === revision.lineKey);
    const nextDomain = interviewDomains.find(candidate => candidate.title === revision.origin.domain);
    if (index < 0 || !nextDomain) return;
    setLineIndex(index);
    setMode('priority');
    setPath({ topic: nextDomain.title, steps: prioritySteps(nextDomain, updatedLines[index].cells),
      choice: { mode: 'priority', domain: nextDomain.title, lineKey: revision.lineKey } });
    setDeferred([]);
    setWaitingAnswers({});
    setNarrative('');
    setNarrating(false);
    setResumingDraft(false);
  }

  function start(withNarrative = false) {
    if (mode === 'priority' && !domain) return;
    const choice: InterviewPathChoice = mode === 'priority' ? {
      mode, domain: domainTitle, lineKey,
      ...(selectedDomain?.priorityActivity ? { priorityActivity: selectedDomain.priorityActivity } : {}),
    }
      : mode === 'review' ? { mode, lineKey: line.cells[0].key }
      : mode === 'diagnostic' ? { mode, domain: diagnosticDomain }
      : mode === 'annual' ? { mode }
      : mode === 'complete' ? completeChoice
      : { mode, pageNumber, rowKey: table.rows[rowIndex].cells[0].key };
    setDeferred([]);
    setWaitingAnswers({});
    setResumingDraft(false);
    setOpenedDraft(latestDraft);
    setPath(completePath ?? { topic, steps, choice });
    setNarrating(withNarrative);
  }

  const resume = useCallback((requestedKey?: string, requestObservation?: boolean) => {
    if (!savedDraft) return;
    const { choice, state } = savedDraft;
    const row = choice.mode === 'row' ? resolveInterviewRow(student, choice) : undefined;
    const resumePath = row?.path ?? resolveInterviewPath(student, choice);
    if (!resumePath) {
      setDraftStatus('Les rubriques de ce brouillon ne sont plus disponibles dans la trame.');
      return;
    }
    if (choice.mode === 'row') {
      if (row) {
        setPageNumber(row.pageNumber);
        setTableIndex(row.tableIndex);
        setRowIndex(row.rowIndex);
      }
    } else if (choice.mode === 'diagnostic') {
      setDiagnosticDomain(choice.domain);
    } else if (choice.mode === 'complete') {
      setCompleteChoice(choice);
    } else if (choice.mode !== 'annual') {
      const lines = projectLines(student);
      const selectedLine = lines.findIndex(l => l.cells[0].key === choice.lineKey);
      if (choice.mode === 'priority') {
        const linked = lines[selectedLine].domain;
        if (linked && linked !== choice.domain && !window.confirm(
          'Cette ligne est maintenant associée au domaine « ' + linked + ' ». Reprendre le brouillon pour « ' + choice.domain + ' » ?',
        )) return;
        setChosenDomains(current => ({ ...current, [choice.lineKey]: {
          domain: choice.domain, priorityActivity: choice.priorityActivity,
        } }));
      }
      setLineIndex(selectedLine);
    }
    setDraftStatus('');
    initialChoiceOpened.current = true;
    setResumingDraft(true);
    setOpenedDraft(savedDraft);
    setDocumentFindings(savedDraft.documentFindings ?? []);
    setMode(choice.mode);
    const fields = new Map(resumePath.steps.map(step => [step.cell.key, step]));
    const desiredKey = requestedKey ?? (state.stage === 'questions' ? state.question?.key : undefined);
    const focusKey = desiredKey && fields.has(desiredKey) ? desiredKey : undefined;
    setPath({ ...resumePath, focusKey, requestKey: requestObservation ? focusKey : undefined });
    setDeferred(savedDraft.deferred.filter(key => fields.has(key) && key !== requestedKey));
    setWaitingAnswers(Object.fromEntries(interviewDraftQuestions(savedDraft).flatMap(entry => {
      const field = fields.get(entry.key);
      return field && (!isStepFilled(student, field) || reopensInterviewStep(student, choice, field)) ? [[entry.key, entry.draft]] : [];
    })));
    setNarrating(state.stage === 'narrative');
    setNarrative(state.stage === 'questions' ? state.narrative : state.previousNarrative ?? '');
    setNarrativeDraft(state.stage === 'narrative' ? state.draft : undefined);
  }, [savedDraft, student]);

  useEffect(() => {
    if (!initialChoice || draftLoading || draftReadError || draftStatus || initialChoiceOpened.current) return;
    if (!savedDraft || draftComplete) {
      openSelectedChoice();
    } else if (initialChoice.mode === 'annual') {
      if (savedDraft.choice.mode === 'annual') resume();
      else openSelectedChoice();
    } else if (initialChoice.classroomReview) {
      const key = initialChoice.cellKey;
      if (key && interviewDraftQuestions(savedDraft).some(question => question.key === key)) resume(key);
      else openSelectedChoice();
    }
  }, [initialChoice, draftLoading, draftReadError, draftComplete, savedDraft, draftStatus, openSelectedChoice, resume]);

  useEffect(() => {
    if (!initialResume || draftLoading || draftReadError || draftStatus || initialChoiceOpened.current) return;
    initialChoiceOpened.current = true;
    if (initialResume.revision !== savedDraft?.revision) {
      setDraftStatus(savedDraft ? 'Le brouillon a changé depuis la relecture. Vous pouvez reprendre la dernière version.'
        : 'Ce brouillon a été supprimé ou terminé depuis la relecture.');
      return;
    }
    resume(initialResume.key, initialResume.requestObservation);
  }, [initialResume, draftLoading, draftReadError, draftStatus, savedDraft, resume]);

  async function pause(state: InterviewDraft['state'], navigate = onClose) {
    if (!path) return;
    if (preservesOtherDraft && !window.confirm('Remplacer le brouillon déjà enregistré par celui de cet entretien ?')) return;
    const activeKey = state.stage === 'questions' ? state.question?.key : undefined;
    const reportedQuestions = Object.entries(waitingAnswers).filter(([key]) => key !== activeKey)
      .map(([key, draft]) => ({ key, draft }));
    if (reportedQuestions.length) state = { ...state, reportedQuestions };
    if (state.stage === 'narrative' && narrative) state = { ...state, previousNarrative: narrative };
    const next: InterviewDraft = {
      version: 1, revision: crypto.randomUUID(), choice: path.choice, deferred, state,
      ...(documentFindings.length ? { documentFindings } : {}),
    };
    await saveInterviewDraft(student.id, next, savedDraft?.revision ?? null);
    navigate();
  }

  async function openReview(question?: QuestionDraft) {
    if (!onReviewBeforeExport) return;
    const hasDraftWork = priorityActivity || (path?.choice.mode === 'priority' && path.choice.priorityCriterion) ||
      narrative.trim() || documentFindings.length || reportedSteps.length || Object.keys(waitingAnswers).length || (question && hasQuestionWork(question));
    if (!missingSteps.length || !hasDraftWork) {
      onReviewBeforeExport();
      return;
    }
    setDraftBusy(true);
    setDraftStatus('');
    try {
      await pause({ stage: 'questions', narrative, question: current && question ? { key: current.cell.key, draft: question } : null },
        onReviewBeforeExport);
    } catch (issue) {
      setDraftStatus(issue instanceof Error && ['InterviewDraftConflict', 'InterviewDraftTooLarge'].includes(issue.name)
        ? issue.message : 'Le brouillon n’a pas pu être enregistré. Les réponses restent accessibles dans cet entretien.');
    } finally { setDraftBusy(false); }
  }

  function rememberAnswer(key: string, draft: QuestionDraft | null) {
    setWaitingAnswers(answers => {
      if (draft && hasQuestionWork(draft)) return { ...answers, [key]: draft };
      if (!(key in answers)) return answers;
      const next = { ...answers };
      delete next[key];
      return next;
    });
  }

  function saveAnswers(changes: Record<string, string>, onlyEmpty = false, expected?: Record<string, string>) {
    const choice = path?.choice;
    const keys = new Set(Object.keys(changes));
    const isPriorityAnswer = path?.steps.some(step => !step.direct && keys.has(step.cell.key));
    const assignment = choice?.mode === 'priority' && isPriorityAnswer
      ? { lineKey: choice.lineKey, domain: choice.domain, expectedDomain: line.domain,
        ...((keys.has(choice.lineKey) || keys.has(line.cells[1].key)) && priorityCriterion ? { priorityCriterion } : {}) } : undefined;
    if (sectionPriority && relatedLine && (current?.planField || current?.perspective || current?.priorityReview)) {
      if (relatedLine.domain && relatedLine.domain !== sectionPriority.domain) {
        return Promise.reject(new Error('Le domaine de cette priorité a changé dans le dossier. Enregistrez le brouillon pour conserver votre réponse.'));
      }
      return onSave(changes, onlyEmpty, { lineKey: sectionPriority.lineKey, domain: sectionPriority.domain,
        expectedDomain: relatedLine.domain, ...(priorityCriterion ? { priorityCriterion } : {}) }, expected);
    }
    if (expected && choice?.mode === 'row' && relatedLine?.domain && keys.has(relatedLine.cells[0].key)) {
      return onSave(changes, onlyEmpty, {
        lineKey: relatedLine.cells[0].key, domain: relatedLine.domain, expectedDomain: relatedLine.domain,
      }, expected);
    }
    return onSave(changes, onlyEmpty, assignment, expected);
  }

  async function discard(close: boolean) {
    if (!savedDraft) { if (close) onClose(); return; }
    if (!close && !window.confirm('Supprimer ce brouillon d’entretien ? Les rubriques déjà validées resteront dans le PPI.')) return;
    setDraftBusy(true);
    setDraftStatus('');
    try {
      await saveInterviewDraft(student.id, null, savedDraft.revision);
      if (close) onClose();
    } catch (issue) {
      setDraftStatus(issue instanceof Error && issue.name === 'InterviewDraftConflict' ? issue.message
        : 'Le brouillon n’a pas pu être supprimé.');
    } finally { setDraftBusy(false); }
  }

  const repere = student.priorityNeeds?.[0]?.label || student.strengths?.academicSkills?.[0];
  return <section aria-labelledby="guided-title" className="mx-auto min-w-0 max-w-3xl space-y-5 [overflow-wrap:anywhere] [&_button]:max-w-full [&_button]:whitespace-normal">
    <header>
      <p className="text-sm text-muted-foreground">PPI de {student.firstName} {student.lastName}</p>
      <h1 id="guided-title" ref={screen === 'loading' ? sectionHeading : undefined} tabIndex={-1} className="text-2xl font-semibold">Entretien guidé</h1>
      {path && <p className="mt-1 text-muted-foreground">{path.topic}</p>}
      {activeSection && sections && <p className="text-sm">{activeSection.title} · Section {activeSectionIndex + 1} sur {sections.length}</p>}
    </header>
    {draftStatus && <p role="status" className="text-sm text-destructive">{draftStatus}</p>}
    {!path && draftReadError && <p role="status" className="text-sm text-destructive">Le brouillon n’a pas pu être chargé.</p>}
    {path && (narrating || !current) && <InterviewDocumentFindings findings={documentFindings} />}
    {!path && preparingDocuments ? <InterviewDocumentPreparation student={student} retained={documentFindings}
      onCancel={() => setPreparingDocuments(false)} onConfirm={findings => {
        setDocumentFindings(findings);
        setPreparingDocuments(false);
      }} /> : !path && draftLoading ? <p role="status">Recherche du brouillon…</p> : !path && showSavedDraft ? (
      <div className="space-y-4 rounded-lg border bg-card p-3 sm:p-5">
        <h2 ref={sectionHeading} tabIndex={-1} className="text-xl font-medium">{draftComplete ? 'Brouillon d’un parcours renseigné' : 'Un entretien est en cours'}</h2>
        <p>{draftComplete ? 'Les réponses validées sont disponibles dans le PPI. Le brouillon reste accessible ici.'
          : initialChoice ? 'Vous pouvez reprendre le brouillon ou ouvrir la rubrique choisie séparément.'
          : 'Reprenez les saisies enregistrées ou choisissez un autre parcours.'}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant={draftComplete ? 'default' : 'outline'} disabled={draftBusy}
            onClick={() => setChoosingPath(true)}>Choisir un autre parcours</Button>
          <Button type="button" variant={draftComplete ? 'outline' : 'default'} disabled={draftBusy} onClick={() => resume()}>
            {draftComplete ? 'Ouvrir le brouillon' : 'Reprendre l’entretien'}
          </Button>
          {initialChoice && <Button type="button" variant="outline" disabled={draftBusy} onClick={openSelectedChoice}>
            {initialChoice.mode === 'annual' ? 'Ouvrir le bilan annuel' : 'Ouvrir la rubrique choisie'}
          </Button>}
          <Button type="button" variant="outline" disabled={draftBusy} onClick={() => discard(false)}>Supprimer le brouillon</Button>
          <Button type="button" variant="ghost" disabled={draftBusy} onClick={onClose}>{closeLabel}</Button>
        </div>
      </div>
    ) : !path ? <>
      {draftReadError && <Button type="button" variant="outline" onClick={onReloadDraft}>Recharger le brouillon</Button>}
      <div className="space-y-4 rounded-lg border bg-card p-3 sm:p-5">
        <h2 ref={sectionHeading} tabIndex={-1} className="text-xl font-medium">Que souhaitez-vous travailler ?</h2>
        {repere && <p>Repère du dossier · {repere}</p>}
        <div>
          <label htmlFor="interview-mode">Parcours</label>
          <select id="interview-mode" className={selectStyle} value={mode} onChange={e => {
            const next = e.target.value as InterviewPathChoice['mode'];
            if (next === 'review' && !line.planned) setLineIndex(recommendedLineIndex(lines, true));
            setMode(next);
          }}>
            <option value="complete">Renseigner le PPI complet</option>
            <option value="priority">Construire une priorité pédagogique</option>
            <option value="diagnostic">Faire une évaluation diagnostique</option>
            <option value="review">Faire le bilan et préparer la suite</option>
            <option value="annual">Rédiger le bilan annuel</option>
            <option value="row">Compléter une autre rubrique de la trame</option>
          </select>
        </div>
        {mode === 'complete' ? <CompleteInterviewSetup student={student} choice={completeChoice} onChange={setCompleteChoice} />
          : mode === 'annual' ? null : mode === 'diagnostic' ? <div>
          <label htmlFor="diagnostic-domain">Domaine à situer</label>
          <select id="diagnostic-domain" className={selectStyle} value={diagnosticDomain} onChange={event => {
            const section = diagnosticSections.find(item => item.domain === event.target.value);
            if (section) setDiagnosticDomain(section.domain);
          }}>
            {diagnosticSections.map(section => <option key={section.domain} value={section.domain}>{section.title}</option>)}
          </select>
        </div> : mode !== 'row' ? <>
          <label className="block">Ligne du plan individualisé
            <select className={selectStyle} value={lineIndex} onChange={e => {
              setLineIndex(+e.target.value);
              setComparing(false);
            }}>
              {lines.map((l,i) => <option key={l.cells[0].key} value={i} disabled={mode === 'review' && !l.planned}>{l.title}{l.date ? ' · ' + l.date : ''} · {l.need || (l.occupied || l.inProgress ? 'En cours' : 'Disponible')}</option>)}
            </select>
          </label>
          {mode === 'priority' && <div>
            <label htmlFor="priority-domain">Domaine à observer</label>
            <select id="priority-domain" className={selectStyle} value={domainTitle} onChange={e => {
              const value = e.target.value;
              setChosenDomains(current => ({ ...current, [lineKey]: { domain: value } }));
            }}>
              <option value="" disabled>Choisir le domaine de cette priorité</option>
              {interviewDomains.map(d => <option key={d.title}>{d.title}</option>)}
            </select>
            {line.domain && line.domain !== domainTitle && <span className="text-sm text-muted-foreground">
              Le domaine de cette ligne sera mis à jour à la validation d’une réponse pédagogique.
            </span>}
          </div>}
          {mode === 'priority' && selectedDomain?.priorityActivity && !comparing && <div className="space-y-2 rounded border p-3 text-sm">
            <p className="font-medium">{priorityActivityLabel}</p>
            <p className="whitespace-pre-wrap">{selectedDomain.priorityActivity}</p>
            <Button type="button" variant="outline" size="sm" onClick={() =>
              setChosenDomains(current => ({ ...current, [lineKey]: { domain: domainTitle } }))}>Retirer cette précision</Button>
          </div>}
          {mode === 'priority' && !line.occupied && !line.domain && priorityCandidates.length > 1 && (comparing ?
            <InterviewPriorityComparison student={student} candidates={priorityCandidates} preferred={domainTitle}
              initialActivity={selectedDomain?.priorityActivity}
              onChoose={(title, activity) => {
                setChosenDomains(current => ({ ...current, [lineKey]: { domain: title, priorityActivity: activity } }));
                setComparing(false);
                document.getElementById('priority-domain')?.focus();
              }} /> :
            <Button type="button" variant="outline" onClick={() => setComparing(true)}>Comparer deux pistes de priorité</Button>
          )}
        </> : <>
          <label className="block">Page de la trame
            <select className={selectStyle} value={pageNumber} onChange={e => { setPageNumber(+e.target.value); setTableIndex(0); setRowIndex(0); }}>
              {ulisPages.filter(p => p.tables.length).map(p => <option key={p.page} value={p.page}>{p.page}. {p.title}</option>)}
            </select>
          </label>
          <label className="block">Tableau
            <select className={selectStyle} value={tableIndex} onChange={e => { setTableIndex(+e.target.value); setRowIndex(0); }}>
              {tables.map((t,i) => <option key={i} value={i}>{t.title}</option>)}
            </select>
          </label>
          <label className="block">Rubrique
            <select className={selectStyle} value={rowIndex} onChange={e => setRowIndex(+e.target.value)}>
              {table.rows.map((r,i) => <option key={i} value={i}>{r.label} · ligne {i+1}</option>)}
            </select>
          </label>
        </>}
        {mode === 'priority' && !domain ? <p>Choisissez le domaine de cette priorité pour ouvrir les observations correspondantes.</p>
        : mode === 'review' && !line.planned
          ? <p>Renseignez une ligne du plan avant d’en faire le bilan.</p>
          : <p>{remaining.length} rubrique{remaining.length > 1 ? 's' : ''} à renseigner sur {steps.length}.</p>}
        <div className="space-y-2 border-t pt-4">
          <h3 className="font-medium">Documents de préparation</h3>
          <Button type="button" variant="outline" onClick={() => setPreparingDocuments(true)}>
            {documentFindings.length ? 'Relire les informations (' + documentFindings.length + ')' : 'Importer des documents'}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="max-md:w-full" disabled={(mode === 'review' && !line.planned) || (mode === 'priority' && !domain)}
            onClick={() => start()}>{remaining.length || (mode === 'priority' && !domain) ? 'Commencer l’entretien' : 'Voir le récapitulatif'}</Button>
          {((mode === 'priority' && narrativeLabels.length > 0) || !!diagnosticNarrativeCriteria?.length) &&
            process.env.NEXT_PUBLIC_PPI_EMULATORS !== '1' &&
            <Button type="button" variant="outline" onClick={() => start(true)}>Commencer par un récit</Button>}
        </div>
      </div>
      {process.env.NEXT_PUBLIC_PPI_EMULATORS === '1' && <p className="text-sm text-muted-foreground">Revue locale · saisie guidée avec les repères pédagogiques intégrés.</p>}
      <Button type="button" variant="outline" onClick={onClose}>{closeLabel}</Button>
    </> : narrating ? (
      <InterviewNarrative student={student} topic={path.topic} labels={narrativeLabels} priorityActivity={priorityActivity}
        diagnostic={diagnosticNarrativeCriteria && { domain: diagnosticDomain, criteria: diagnosticNarrativeCriteria }}
        draft={narrativeDraft} initialNarrative={narrative}
        onPause={draft => pause({ stage: 'narrative', draft })}
        onContinue={text => {
          const next = text.trim().length <= MAX_NARRATIVE_LENGTH ? text.trim() : '';
          if (diagnosticNarrativeCriteria && next !== narrative) {
            setWaitingAnswers(answers => Object.fromEntries(Object.entries(answers).map(([key, answer]) => [key,
              answer.followUp && !answer.answer.trim() && !answer.history.length && answer.proposal === null
                ? { ...answer, followUp: '', teaching: '' } : answer,
            ])));
          }
          setNarrative(next);
          setNarrativeDraft(undefined);
          setNarrating(false);
        }}
        onSave={async accepted => {
          const values: Record<string, string> = {};
          for (const proposal of accepted) {
            if ('criterion' in proposal) {
              const step = path.steps.find(item => item.criterion === proposal.criterion);
              if (!step?.positionCell) continue;
              values[step.cell.key] = proposal.text;
              values[step.positionCell.key] = proposal.position;
            } else {
              const step = path.steps.find(item => item.label === proposal.label);
              if (step) values[step.cell.key] = proposal.text;
            }
          }
          await saveAnswers(values, true);
          for (const key of Object.keys(values)) rememberAnswer(key, null);
        }} />
    ) : <>
      {path.choice.mode === 'review' && !current?.priorityReview && <details className="rounded border p-3" open>
        <summary className="cursor-pointer">Priorité relue{line.date ? ' · ' + line.date : ''}</summary>
        <p className="mt-2 whitespace-pre-wrap text-sm">{planContext(student, line.cells)}</p>
      </details>}
      {previousContext && <details className="rounded border p-3">
        <summary className="cursor-pointer">Point de départ de cette révision</summary>
        <p className="mt-2 whitespace-pre-wrap text-sm">{previousContext}</p>
        <p className="mt-2 text-sm">Les observations du diagnostic d’entrée restent dans leur rubrique. Pour décrire une évolution, appuyez-vous sur une observation récente.</p>
      </details>}
      <details className="rounded border p-3" open={!current}>
        <summary className="cursor-pointer">Rubriques du parcours · {activeSteps.length - missingSteps.length} sur {activeSteps.length} renseignées</summary>
        {path.sections && missingKeys && <ul className="mt-3 space-y-1 text-sm">
          {path.sections.map(section => <li key={section.id}>{section.title} · {
            section.steps.filter(step => !missingKeys.has(step.cell.key)).length} sur {section.steps.length} renseignées</li>)}
        </ul>}
        {(!path.sections || activeSection) && <dl className="mt-3 space-y-2">{(activeSection?.steps ?? activeSteps).map(s => <div key={s.cell.key}>
          <dt className="font-medium">{s.label}</dt>
          <dd className="whitespace-pre-line text-sm">{stepSummary(student, s) || (deferred.includes(s.cell.key) ? 'Reportée · à observer' : 'À renseigner')}</dd>
        </div>)}</dl>}
      </details>
      {current && questionStep ? <InterviewQuestion key={current.cell.key} step={questionStep}
        topic={activeSection?.domain ?? activeSection?.title ?? path.topic} student={student}
        annualField={annualField} annualSources={annualSources}
        collectedPerspectives={collectedPerspectives}
        documentFindings={documentFindings}
        priorityActivity={activityForQuestion}
        priorityCriterion={!planRevision && !plannedObservation && (current.planField || current.priorityReview) ? priorityCriterion : undefined}
        criterionChoices={criterionChoices.length >= (planDomain === 'Lecture' ? 2 : 1) ? criterionChoices : undefined}
        onChoosePriorityCriterion={(path.choice.mode === 'priority' || sectionPriority) && current.planField === 'need' ? choice => {
          if (choice && planDomain !== priorityCriterionDomain(choice)) return;
          setPath(previous => {
            if (previous?.choice.mode === 'priority') return { ...previous, choice: { ...previous.choice, priorityCriterion: choice } };
            if (previous?.choice.mode !== 'complete') return previous;
            return { ...previous, choice: { ...previous.choice, priorities: previous.choice.priorities.map(priority =>
              priority.lineKey === sectionPriority?.lineKey ? { ...priority, priorityCriterion: choice } : priority) } };
          });
        } : undefined}
        revisionPlan={revisionPlan && {
          ...revisionPlan,
          onSave: async (values, expected) => {
            const changes = Object.fromEntries(revisionPlanFields.flatMap(field => {
              const value = values[field];
              return value ? [[revisionPlanCells[field].key, value]] : [];
            }));
            await saveAnswers(changes, true, expected);
            for (const key of Object.keys(changes)) rememberAnswer(key, null);
            const draft = waitingAnswers[current.cell.key];
            if (draft?.revisionPlan && !changes[current.cell.key]) {
              rememberAnswer(current.cell.key, { ...draft, revisionPlan: undefined });
            }
          },
        }}
        pupilChoiceTrial={pupilChoiceTrial}
        countingTransfer={countingTransfer}
        narrative={current.direct || freshDiagnostic || planRevision || plannedObservation ? undefined : narrative} freshDiagnostic={freshDiagnostic}
        startClassroomReview={classroomReview}
        startObservationRequest={path.requestKey === current.cell.key}
        onSaveDiagnosticPreparation={onSaveDiagnosticPreparation}
        diagnosticObservations={planRevision || current.priorityReview ? [] : diagnosticObservations} reviewPlan={plannedObservation ? undefined : reviewPlan}
        transferSource={planRevision ? undefined : transferSource} reusableObservations={planRevision ? undefined : reusableObservations}
        revision={planRevision && {
          check: planRevision.check, question: planRevision.question, evidence: planRevision.evidence,
          previousText: readUlisCell(student, current.cell),
        }}
        revisionChanged={revisionChanged}
        plannedObservation={plannedObservation} plannedObservationChanged={plannedObservationChanged}
        onRefreshObservation={updatedPreparation && plannedChoice ? () => {
          setPath({ ...path, choice: { ...plannedChoice, plannedObservation: updatedPreparation } });
        } : undefined}
        onRefreshRevision={planRevision && revisionChoice ? () => {
          const value = readUlisCell(student, current.cell);
          setPath({ ...path, choice: { ...revisionChoice, planRevision: {
            check: planRevision.check, question: '', evidence: [], expected: [{ key: current.cell.key, value }],
          } } });
        } : undefined}
        draft={waitingAnswers[current.cell.key]}
        onPause={draft => pause({ stage: 'questions', narrative, question: { key: current.cell.key, draft } })}
        onEditNarrative={diagnosticNarrativeCriteria && process.env.NEXT_PUBLIC_PPI_EMULATORS !== '1' ? draft => {
          rememberAnswer(current.cell.key, draft);
          setNarrating(true);
        } : undefined}
        onReviewBeforeExport={onReviewBeforeExport ? openReview : undefined}
        context={freshDiagnostic || planRevision || plannedObservation ? '' : context} onExit={reset} onDefer={draft => {
          rememberAnswer(current.cell.key, draft);
          setDeferred(d => [...d, current.cell.key]);
        }}
        onDeferSection={sectionPending.length > 1 ? draft => {
          rememberAnswer(current.cell.key, draft);
          setDeferred(previous => [...new Set([...previous, ...sectionPending.map(step => step.cell.key)])]);
        } : undefined}
        onReviewSummary={path.choice.mode === 'review' && selectedReview.trim() ? draft => {
          rememberAnswer(current.cell.key, draft);
          setDeferred(missingSteps.map(step => step.cell.key));
        } : undefined}
        onSave={async (value, position, sourceSnapshot, trialAssessment) => {
          if (plannedObservation && rowKey) {
            await onRecordFollowUp(rowKey, value, plannedObservation);
            setPath(previous => previous === path ? { ...path, targetAnswered: true } : previous);
          } else if (planRevision) {
            const expected = Object.fromEntries(planRevision.expected.map(({ key, value }) => [key, value]));
            await saveAnswers({ [current.cell.key]: value }, false, expected);
            setPath(previous => previous === path ? { ...path, targetAnswered: true } : previous);
          } else if (current.positionCell && position) {
            const changes = { [current.cell.key]: value, [current.positionCell.key]: position };
            const expected = { [current.cell.key]: readUlisCell(student, current.cell),
              [current.positionCell.key]: readUlisCell(student, current.positionCell) };
            await saveAnswers(changes, false, expected);
            if (targetsDiagnostic(path.choice, current)) {
              setPath(previous => previous === path ? { ...path, targetAnswered: true } : previous);
            }
          } else {
            const planCells = relatedLine && (current.priorityReview ? relatedLine.cells.slice(1, 5)
              : current.planField === 'transfer' ? relatedLine.cells.slice(1, 3) : undefined);
            const checkedCells = selectedCriterionCells ? [selectedCriterionCells.observation, selectedCriterionCells.position] : planCells;
            const expected = checkedCells
              ? { ...sourceSnapshot, ...Object.fromEntries(checkedCells.map(cell => [cell.key, readUlisCell(student, cell)])) } : sourceSnapshot;
            const changes = { [current.cell.key]: value };
            const assessmentCell = current.planField === 'transfer' && relatedLine?.cells[4];
            if (trialAssessment && assessmentCell) changes[assessmentCell.key] = trialAssessment;
            if (classroomReview && pendingClassroom) {
              if (pendingClassroom.previous) {
                changes[current.cell.key] = [value, classroomHistoryHeading + '\n' + pendingClassroom.previous].join('\n\n');
              }
              await saveAnswers(changes, false, { ...expected, [current.cell.key]: selectedReview });
            } else {
              await saveAnswers(changes, true, expected);
            }
            if (classroomReview) setPath(previous => previous === path ? { ...path, targetAnswered: true } : previous);
          }
          rememberAnswer(current.cell.key, null);
        }} /> :
        <div className="space-y-3">
          <h2 ref={sectionHeading} tabIndex={-1} className="text-xl font-semibold">{observationsPending ? 'Il reste des observations à recueillir' : 'Parcours renseigné'}</h2>
          {!!pendingDiagnosticSteps.length && <p className="text-sm">Les critères à préciser restent accessibles depuis la relecture du PPI.</p>}
          {classroomReview && pendingClassroom !== undefined && <p className="text-sm">Le relevé de classe reste à consigner. Vous pourrez le rouvrir depuis le dossier.</p>}
          {!!reportedSteps.length && <InterviewDeferred steps={reportedSteps} topic={path.topic} answers={waitingAnswers} busy={draftBusy}
            onResume={(key, prepareRequest) => {
              setDeferred(previous => previous.filter(entry => entry !== key));
              setPath({ ...path, focusKey: key, requestKey: prepareRequest ? key : undefined });
            }} />}
          {path.choice.mode === 'priority' && <InterviewPlanReview steps={path.steps} student={student}
            onSave={(changes, expected) => saveAnswers(changes, false, expected)} />}
          {reviewedLine && !!selectedReview.trim() && pendingClassroom === undefined && <PriorityFollowUpEditor key={'suite-' + reviewedLine.cells[0].key}
            student={student} line={reviewedLine.cells[0].key} onSave={onSaveFollowUp} onRecord={startPlannedObservation} />}
          {reviewedLine && !!selectedReview.trim() && pendingClassroom === undefined && <InterviewNextRevision key={reviewedLine.cells[0].key}
            source={{ key: reviewedLine.cells[0].key, review: selectedReview, need: reviewedLine.need,
              objective: readUlisCell(student, reviewedLine.cells[1]), assessment: readUlisCell(student, reviewedLine.cells[4]),
              domain: reviewedLine.domain }}
            student={student}
            latest={revisionNumbers(student).at(-1) ?? 1}
            onCreate={input => canLeave() ? onCreateRevision(input) : Promise.resolve(null)} onStart={startNextRevision} />}
          <div className="flex flex-wrap gap-2">
            {completedDiagnostic && (diagnosticPriorityIndex >= 0 || availablePriorityIndex >= 0) &&
              <Button type="button" disabled={draftBusy} onClick={() => prepareDiagnosticPriority(completedDiagnostic,
                diagnosticPriorityIndex >= 0 ? diagnosticPriorityIndex : availablePriorityIndex)}>
                Construire une priorité à partir du diagnostic
              </Button>}
            {completedDiagnostic && availablePriorityIndex >= 0 && !savedDraft && !deferred.length && priorityCandidates.length > 1 &&
              <Button type="button" variant="outline" disabled={draftBusy} onClick={() => {
                reset();
                setMode('priority');
                setLineIndex(availablePriorityIndex);
                setComparing(true);
              }}>Comparer deux pistes de priorité</Button>}
            {!!reportedSteps.length && <Button type="button" variant="outline" disabled={draftBusy} onClick={async () => {
              setDraftBusy(true);
              try { await pause({ stage: 'questions', narrative, question: null }); }
              catch (issue) {
                setDraftStatus(issue instanceof Error && ['InterviewDraftConflict', 'InterviewDraftTooLarge'].includes(issue.name) ? issue.message
                  : 'Le brouillon n’a pas pu être enregistré.');
              } finally { setDraftBusy(false); }
            }}>Enregistrer le brouillon et quitter</Button>}
            {!!reportedSteps.length && <Button type="button" disabled={draftBusy} onClick={() => setDeferred([])}>Reprendre les rubriques reportées</Button>}
            {path.choice.mode === 'priority' && line.planned && <Button type="button" disabled={draftBusy} onClick={startReview}>
              Faire le bilan de cette priorité
            </Button>}
            {onReviewBeforeExport && <Button type="button" variant="outline" disabled={draftBusy} onClick={() => void openReview()}>
              Relire avant export
            </Button>}
            <Button variant="outline" disabled={draftBusy} onClick={() => reset()}>Choisir un autre parcours</Button>
            <Button variant="outline" disabled={draftBusy} onClick={() => {
              if (!canLeave()) return;
              if (observationsPending || preservesOtherDraft) onClose();
              else void discard(true);
            }}>
              {savedDraft && !observationsPending && !preservesOtherDraft ? 'Terminer et supprimer le brouillon' : closeLabel}
            </Button>
          </div>
        </div>}
    </>}
  </section>;
}
