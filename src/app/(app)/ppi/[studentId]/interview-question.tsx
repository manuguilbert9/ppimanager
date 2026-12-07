'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { analyseAnswer } from '@/ai/interview/analyse-answer';
import { auth } from '@/lib/firebase';
import type { InterviewStep } from '@/lib/ppi-interview';
import { interviewTextMask } from '@/lib/interview-privacy';
import { priorityReviewPlanFields, priorityReviewPlanLabels, reviewFieldLabels, reviewFieldLimit, type PriorityReviewPlan } from '@/lib/interview-review';
import type { PlanRevisionContext } from '@/lib/interview-plan-revision';
import { followUpExcerpt, followUpSourceLimits, formatFollowUpConditions, type PriorityFollowUp } from '@/lib/priority-follow-up';
import { formatPupilExpression, newPupilExpression, pupilExpressionExcerpt, pupilExpressionSchema } from '@/lib/interview-perspectives';
import { referencesFor } from '@/lib/interview-references';
import { diagnosticCriteria, diagnosticIntervention, diagnosticInterventionSource, isPriorityCriterion,
  priorityCriterionDomain, priorityCriterionLabel, type DiagnosticObservation, type PriorityCriterion } from '@/lib/ppi-diagnostic-criteria';
import { interviewDialogueLength, MAX_INTERVIEW_DIALOGUE_LENGTH, MAX_INTERVIEW_HISTORY, type QuestionDraft } from '@/lib/interview-draft';
import { defaultAnnualReviewSources, type AnnualReviewField, type AnnualReviewSource } from '@/lib/interview-annual-review';
import type { RevisionPlanDraft } from '@/lib/interview-revision-plan';
import { diagnosticPreparationExamples, readDiagnosticPreparation, type SaveDiagnosticPreparation } from '@/lib/diagnostic-observation-preparation';
import { canRequestObservation, observationRequestMessage, type ObservationRequestDraft } from '@/lib/interview-observation-request';
import { diagnosticTrialsSchema, formatDiagnosticTrials, hasDiagnosticTrialNotes, newDiagnosticTrials, readingTrialModes, type DiagnosticTrial, type DiagnosticTrialDrafts } from '@/lib/diagnostic-trials';
import { assessmentDifferenceRequired, classroomEvidenceFields, classroomEvidenceFromDraft, countingClassroomTasks, countingTransferTimingLimit,
  classroomHistoryHeading, formatClassroomEvidence, formatCountingAssessment, newClassroomEvidenceDraft, pendingClassroomReview,
  type ClassroomObservation, type CountingTransferChoice, type PupilChoiceTrial, type TransferPlanSource } from '@/lib/interview-transfer';
import { normalizeObservationQuote, reusableObservationLimit, reusableObservationTextLimit, type ReusableObservation } from '@/lib/interview-observation-reuse';
import { priorityActivityLabel } from '@/lib/interview-priority-comparison';
import type { Student } from '@/types';
import { InterviewDictation } from './interview-dictation';
import { InterviewPayloadPreview } from './interview-payload-preview';
import { DiagnosticPreparationEditor } from './diagnostic-preparation';
import { DiagnosticTrialsEditor } from './diagnostic-trials-editor';
import { ClassroomEvidenceEditor, classroomObservationFieldId } from './classroom-evidence-editor';
import { ObservationRequestEditor } from './observation-request-editor';
import { PupilExpressionEditor } from './pupil-expression-editor';
import { InterviewRevisionPlan, type RevisionPlanSource } from './interview-revision-plan';
import { normalizeSchoolDate } from '@/lib/school-date';
import { formatDocumentFinding, type DocumentFinding } from '@/lib/interview-documents';
import { InterviewDocumentFindings } from './interview-document-findings';
import { InvalidUlisDate, isUlisDateKey, readUlisCell, ulisDateHint } from '@/lib/ulis-template';

const dictationFieldIds: Record<string, string> = {
  answer: 'interview-answer',
  '0': 'diagnostic-trial-0-observation',
  '1': 'diagnostic-trial-1-observation',
  classroom: 'classroom-evidence-observation',
  classroomSupport: 'classroom-evidence-supportUsed',
  classroomDifference: 'classroom-evidence-assessmentDifference',
  observationReport: 'observation-request-reply',
  countingTiming: 'counting-transfer-timing',
  pupil: 'pupil-expression-response',
};

interface Props {
  student: Student;
  step: InterviewStep;
  topic: string;
  context: string;
  documentFindings: DocumentFinding[];
  priorityActivity?: string;
  priorityCriterion?: PriorityCriterion;
  criterionChoices?: (DiagnosticObservation & { criterion: PriorityCriterion })[];
  onChoosePriorityCriterion?: (priority?: PriorityCriterion) => void;
  narrative?: string;
  diagnosticObservations: DiagnosticObservation[];
  reviewPlan?: PriorityReviewPlan;
  annualField?: AnnualReviewField;
  annualSources?: AnnualReviewSource[];
  revisionPlan?: RevisionPlanSource;
  transferSource?: TransferPlanSource;
  reusableObservations?: { observations: ReusableObservation[]; expected: Record<string, string> };
  freshDiagnostic: boolean;
  revision?: PlanRevisionContext;
  revisionChanged?: boolean;
  onRefreshRevision?: () => void;
  plannedObservation?: PriorityFollowUp;
  plannedObservationChanged?: boolean;
  onRefreshObservation?: () => void;
  collectedPerspectives?: { label: string; text: string }[];
  pupilChoiceTrial?: { source: PupilChoiceTrial; expected: Record<string, string>; assessment: string };
  countingTransfer?: {
    findings: (DiagnosticObservation & { criterion: CountingTransferChoice['criterion']; expected: Record<string, string> })[];
    assessment: string;
  };
  startObservationRequest?: boolean;
  startClassroomReview?: boolean;
  onSaveDiagnosticPreparation: SaveDiagnosticPreparation;
  onSave: (value: string, position?: string, sourceSnapshot?: Record<string, string>, trialAssessment?: string) => Promise<void>;
  onDefer: (draft: QuestionDraft) => void;
  onDeferSection?: (draft: QuestionDraft) => void;
  onExit: (hasAnswer: boolean) => void;
  onReviewSummary?: (draft: QuestionDraft) => void;
  onReviewBeforeExport?: (draft: QuestionDraft) => Promise<void>;
  onEditNarrative?: (draft: QuestionDraft) => void;
  draft?: QuestionDraft;
  onPause: (draft: QuestionDraft) => Promise<void>;
}

export function InterviewQuestion({ student, step, topic, context, documentFindings, priorityActivity, priorityCriterion, criterionChoices, onChoosePriorityCriterion,
  narrative, diagnosticObservations, reviewPlan, annualField, annualSources, revisionPlan, transferSource,
  reusableObservations: domainObservationsToReuse,
  freshDiagnostic, revision, revisionChanged, onRefreshRevision, plannedObservation, plannedObservationChanged, onRefreshObservation,
  collectedPerspectives, pupilChoiceTrial, countingTransfer,
  startObservationRequest, startClassroomReview, onSaveDiagnosticPreparation, onSave, onDefer, onDeferSection, onExit, onReviewSummary, onReviewBeforeExport, onEditNarrative,
  draft, onPause }: Props) {
  const local = process.env.NEXT_PUBLIC_PPI_EMULATORS === '1';
  const [annualSourceKeys, setAnnualSourceKeys] = useState(draft?.annualReviewSources);
  const [revisionPlanDraft, setRevisionPlanDraft] = useState(draft?.revisionPlan);
  const [showRevisionPlan, setShowRevisionPlan] = useState(!!draft?.revisionPlan);
  const dateField = isUlisDateKey(step.cell.key);
  const direct = local || step.direct || dateField;
  const criterionId = step.criterion;
  const criterion = criterionId && diagnosticCriteria[criterionId];
  const observation = criterion ? readUlisCell(student, step.cell) : '';
  const savedPosition = step.positionCell ? readUlisCell(student, step.positionCell) : '';
  const baseline = criterion ? { observation, position: savedPosition } : undefined;
  const updatedSinceDraft = !!(baseline && draft?.diagnosticBaseline &&
    (baseline.observation !== draft.diagnosticBaseline.observation || baseline.position !== draft.diagnosticBaseline.position));
  const [answer, setAnswer] = useState(draft?.answer ?? (freshDiagnostic ? '' : observation));
  const [followUp, setFollowUp] = useState(updatedSinceDraft ? '' : draft?.followUp ?? '');
  const [teaching, setTeaching] = useState(updatedSinceDraft ? '' : draft?.teaching ?? '');
  const [history, setHistory] = useState<QuestionDraft['history']>(draft?.history ?? []);
  const [proposal, setProposal] = useState<string | null>(updatedSinceDraft ? null : draft?.proposal ?? null);
  const [reviewNote, setReviewNote] = useState(updatedSinceDraft ? '' : draft?.reviewNote ?? '');
  const [position, setPosition] = useState((!updatedSinceDraft && draft?.position) || (freshDiagnostic ? '' : savedPosition));
  const [reuse, setReuse] = useState(draft?.reusedObservations);
  const [comparisonEnabled, setComparisonEnabled] = useState(!!criterionId && !!draft?.diagnosticComparison?.enabled);
  const [trials, setTrials] = useState((criterionId && draft?.diagnosticComparison?.trials) || newDiagnosticTrials);
  const [classroomEnabled, setClassroomEnabled] = useState(!!step.priorityReview && (draft?.classroomEvidence?.enabled ?? !!startClassroomReview));
  const pendingClassroom = step.priorityReview && startClassroomReview ? pendingClassroomReview(readUlisCell(student, step.cell)) : undefined;
  const [classroom, setClassroom] = useState(() => (step.priorityReview && draft?.classroomEvidence?.draft) || {
    ...newClassroomEvidenceDraft(), pendingNote: pendingClassroom?.note ?? '',
  });
  const [pupilEnabled, setPupilEnabled] = useState(step.perspective === 'student' && !!draft?.pupilExpression?.enabled);
  const [pupil, setPupil] = useState((step.perspective === 'student' && draft?.pupilExpression?.draft) || newPupilExpression);
  const [pupilNeedsEdit, setPupilNeedsEdit] = useState(!!draft?.pupilExpression?.needsEdit);
  const [trialEnabled, setTrialEnabled] = useState(!!draft?.pupilChoiceTrial?.enabled);
  const [countingChoice, setCountingChoice] = useState<CountingTransferChoice | undefined>(draft?.countingTransfer);
  const [countingTiming, setCountingTiming] = useState(draft?.countingTransfer?.timing ?? '');
  const [trialAssessment, setTrialAssessment] = useState(draft?.countingTransfer?.assessment ?? draft?.pupilChoiceTrial?.assessment ?? '');
  const [copyTrialAssessment, setCopyTrialAssessment] = useState(draft?.countingTransfer?.copyAssessment ?? !!draft?.pupilChoiceTrial?.copyAssessment);
  const [observationPanel, setObservationPanel] = useState<'request' | 'report' | null>(() =>
    startObservationRequest || draft?.observationRequest?.message !== undefined ? 'request'
      : draft?.observationRequest ? 'report' : null);
  const [observationRequest, setObservationRequest] = useState<ObservationRequestDraft>(draft?.observationRequest ?? {});
  const [planAtAnalysis, setPlanAtAnalysis] = useState(draft?.planAtAnalysis);
  const [dictationTarget, setDictationTarget] = useState('answer');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState('');
  const [dateInvalid, setDateInvalid] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const references = step.direct ? [] : referencesFor(topic, step.label);
  const trialQuestion = 'Dans quelle activité de classe souhaitez-vous essayer le support choisi par l’élève ?';
  const countingFinding = countingTransfer?.findings.find(item => item.criterion === countingChoice?.criterion);
  const trialActive = !!pupilChoiceTrial && trialEnabled;
  const countingQuestion = countingChoice && countingClassroomTasks[countingChoice.task].prompt;
  const initialQuestion = countingQuestion || (trialActive ? trialQuestion : step.question);
  const question = followUp || revision?.question || initialQuestion;
  const turns = answer.trim() ? [...history, { question, answer: answer.trim() }] : history;
  const dialogueTooLong = !direct && (interviewDialogueLength(turns) > MAX_INTERVIEW_DIALOGUE_LENGTH || history.length >= MAX_INTERVIEW_HISTORY);
  const fullAnswer = turns.map(turn => turn.answer).filter(Boolean).join('\n');
  const reviewingProposal = proposal !== null;
  const classroomAssessmentChanged = classroomEnabled && classroom.status === 'observed' &&
    !!classroom.assessmentReference && classroom.assessmentReference !== (reviewPlan?.assessment || undefined);
  const sourceChanged = revisionChanged || plannedObservationChanged || classroomAssessmentChanged || (!!countingChoice && !countingFinding);
  const positionValid = !criterion || criterion.options.some(option => option.position === position);
  const mask = useMemo(() => interviewTextMask(student), [student]);
  const diagnosticPreparation = criterionId ? readDiagnosticPreparation(student.ulisDiagnosticPreparations?.[criterionId]) : undefined;
  const canPrepareRequest = !!plannedObservation || canRequestObservation(step);
  const requestEditorVisible = canPrepareRequest && observationPanel !== null && !reviewingProposal;
  const hasRequestWork = observationRequest.message !== undefined || !!observationRequest.role || !!observationRequest.note;
  const maskedContext = useMemo(() => mask(context), [mask, context]);
  const maskedActivity = priorityActivity && mask(priorityActivity).trim();
  const maskedNarrative = useMemo(() => narrative && mask(narrative), [mask, narrative]);
  const maskedRevision = revision && {
    check: revision.check, question: mask(revision.question),
    previousText: mask(revision.previousText).slice(0, reviewFieldLimit),
    evidence: revision.evidence.map(({ field, quote }) => ({ field, quote: mask(quote).slice(0, 1000) })),
  };
  const maskedFollowUp = plannedObservation && {
    previousReview: followUpExcerpt(mask(plannedObservation.source.review), followUpSourceLimits.review),
    preparation: {
      task: mask(plannedObservation.task), comparison: mask(plannedObservation.comparison), record: mask(plannedObservation.record),
    },
  };
  const comparison = criterionId && comparisonEnabled ? diagnosticTrialsSchema.safeParse(trials).data : undefined;
  const maskTrial = (trial: DiagnosticTrial) => ({
    task: mask(trial.task), support: mask(trial.support), observation: mask(trial.observation),
  });
  const maskedTrials: DiagnosticTrialDrafts | undefined = comparison && [maskTrial(comparison[0]), maskTrial(comparison[1])];
  const hasTrialNotes = hasDiagnosticTrialNotes(trials);
  const classroomEvidence = classroomEnabled ? classroomEvidenceFromDraft(classroom) : undefined;
  const maskClassroomObservation = (value: ClassroomObservation) => ({
    ...maskTrial(value),
    ...(value.session ? { session: mask(value.session) } : {}),
    ...(value.supportUsed === undefined ? {} : { supportUsed: mask(value.supportUsed) }),
    ...(value.assessmentComparison ? { assessmentComparison: value.assessmentComparison } : {}),
    ...(value.assessmentDifference ? { assessmentDifference: mask(value.assessmentDifference) } : {}),
  });
  const maskedClassroomEvidence = classroomEvidence && (classroomEvidence.status === 'observed'
    ? { status: classroomEvidence.status, ...maskClassroomObservation(classroomEvidence),
      ...(classroomEvidence.assessmentReference ? { assessmentReference: mask(classroomEvidence.assessmentReference) } : {}),
      ...(classroomEvidence.additional ? { additional: classroomEvidence.additional.map(maskClassroomObservation) } : {}) }
    : { ...classroomEvidence, pendingNote: mask(classroomEvidence.pendingNote) });
  const hasClassroomDraft = classroom.status === 'pending' ||
    !!classroom.additional?.length || !!classroom.assessmentComparison ||
    [classroom.session, classroom.task, classroom.support, classroom.supportUsed, classroom.observation, classroom.pendingNote].some(text => text?.trim());
  const additionalClassroomTargets = classroomEnabled && classroom.status === 'observed'
    ? (classroom.additional ?? []).flatMap((item, index) => (['observation', 'supportUsed', 'assessmentDifference'] as const)
      .filter(field => field === 'observation' || (field === 'supportUsed' ? item.supportUsed !== undefined : assessmentDifferenceRequired(item.assessmentComparison)))
      .map(field => ({
      id: classroomObservationFieldId(index + 1, field),
      label: 'Relevé de classe ' + (index + 2) + (field === 'observation' ? ' · Observation' : field === 'supportUsed' ? ' · Aides utilisées' : ' · Écart relevé'),
      index, field,
    }))) : [];
  const pupilExpression = pupilEnabled ? pupilExpressionSchema.safeParse(pupil).data : undefined;
  const hasPupilDraft = Object.values(pupil).some(text => text.trim());
  const maskedPupilExpression = pupilExpression && {
    task: mask(pupilExpression.task), prompt: mask(pupilExpression.prompt), mode: pupilExpression.mode,
    response: mask(pupilExpression.response), use: mask(pupilExpression.use),
  };
  const readingModes = criterionId === 'readingComprehension' ? readingTrialModes : undefined;
  const scopedDomain = priorityCriterion ? priorityCriterionDomain(priorityCriterion) : undefined;
  const countingChoices = criterionChoices?.[0] && priorityCriterionDomain(criterionChoices[0].criterion) === 'Nombres et calcul';
  const observationRecord = comparison ? formatDiagnosticTrials(comparison, criterionId)
    : classroomEvidence ? formatClassroomEvidence(classroomEvidence) : pupilExpression ? formatPupilExpression(pupilExpression) : '';
  const manualAnswer = observationRecord ? [observationRecord, fullAnswer && 'Précisions\n' + fullAnswer].filter(Boolean).join('\n\n') : fullAnswer;
  const canStartFromNarrative = !!(criterion && !direct && maskedNarrative?.trim() && !followUp && !turns.length);
  const canAnalyse = comparisonEnabled ? !!comparison : classroomEnabled ? !!classroomEvidence
    : pupilEnabled ? !!pupilExpression && (!pupilNeedsEdit || !!answer.trim()) : !!answer.trim() || canStartFromNarrative;
  const selectedAnnualSources = annualSourceKeys
    ? (annualSources ?? []).filter(source => annualSourceKeys.includes(source.key))
    : defaultAnnualReviewSources(annualSources ?? []);
  const reusableObservations = annualField ? {
    observations: selectedAnnualSources.map(({ label, text }) => ({ label, text })),
    expected: Object.fromEntries(selectedAnnualSources.flatMap(source => Object.entries(source.expected))),
  } : domainObservationsToReuse;
  const maskedReusable = reusableObservations?.observations.flatMap(item => {
    const text = mask(item.text).slice(0, reusableObservationTextLimit).trim();
    return text ? [{ label: mask(item.label), text }] : [];
  }) ?? [];
  const reuseSignature = maskedReusable.length && reusableObservations
    ? JSON.stringify([Object.keys(reusableObservations.expected), maskedReusable]) : '';
  const changedReuse = !!reuse && reuse.signature !== reuseSignature;
  const useAnnualSources = !!annualField && !!reuseSignature;
  const hasAnnualAnalysis = annualSources?.some(source => source.kind === 'analysis');
  const reuseLabel = hasAnnualAnalysis ? 'Analyse annuelle et bilans de priorité'
    : annualField ? 'Bilans de priorité' : 'Observations déjà enregistrées';
  const reusablePreview = maskedReusable.map(item => item.label + '\n' + item.text).join('\n\n');
  const maskedTurns = turns.map(turn => ({ question: mask(turn.question), answer: mask(turn.answer) }));
  const maskedDiagnostics = diagnosticObservations.map(item => ({ ...item, observation: mask(item.observation) }));
  const reviewRows = reviewPlan ? priorityReviewPlanFields.filter(field => !!reviewPlan[field]) : [];
  const visibleReviewRows = reviewRows.filter(field => field !== 'assessment' || !classroomEnabled || reviewingProposal);
  const maskedReviewPlan = reviewRows.length && reviewPlan ? {
    objective: mask(reviewPlan.objective), assessment: mask(reviewPlan.assessment),
    device: mask(reviewPlan.device), transfer: mask(reviewPlan.transfer),
  } : undefined;
  const maskedTransferSource = transferSource && { objective: mask(transferSource.objective), device: mask(transferSource.device) };
  const maskedTrial = trialActive && pupilChoiceTrial ? {
    choice: pupilExpressionExcerpt(mask(pupilChoiceTrial.source.choice), 1200),
    adults: followUpExcerpt(mask(pupilChoiceTrial.source.adults), 1200),
  } : undefined;
  const maskedCounting = countingChoice && countingFinding ? {
    task: countingChoice.task, criterion: countingFinding.criterion, position: countingFinding.position,
    observation: mask(countingFinding.observation),
    ...(countingTiming.trim() ? { timing: mask(countingTiming.trim()) } : {}),
  } : undefined;
  const planSignature = step.priorityReview || step.planField === 'transfer'
    ? JSON.stringify([maskedTransferSource, maskedReviewPlan, ...(maskedTrial ? [maskedTrial] : []), ...(maskedCounting ? [maskedCounting] : [])]) : undefined;
  const changedPlan = planAtAnalysis !== undefined && planAtAnalysis !== planSignature;
  const currentAssessment = countingChoice ? countingTransfer?.assessment : trialActive ? pupilChoiceTrial?.assessment : undefined;
  const canCopyTrialAssessment = currentAssessment !== undefined && !currentAssessment.trim();
  const assessmentToSave = copyTrialAssessment && canCopyTrialAssessment ? trialAssessment.trim() : undefined;
  useEffect(() => { if (!showRevisionPlan) heading.current?.focus(); }, [question, reviewingProposal, showRevisionPlan]);

  const draftSnapshot = { answer, followUp, teaching, history, proposal, ...(reviewNote ? { reviewNote } : {}),
    ...(revisionPlanDraft ? { revisionPlan: revisionPlanDraft } : {}),
    ...(annualSourceKeys ? { annualReviewSources: annualSourceKeys } : {}),
    ...(criterion ? { position, diagnosticBaseline: baseline } : {}), ...(reuse ? { reusedObservations: reuse } : {}),
    ...(comparisonEnabled || hasTrialNotes ? { diagnosticComparison: { enabled: comparisonEnabled, trials } } : {}),
    ...(classroomEnabled || hasClassroomDraft ? { classroomEvidence: { enabled: classroomEnabled, draft: classroom } } : {}),
    ...(pupilEnabled || hasPupilDraft ? { pupilExpression: { enabled: pupilEnabled, draft: pupil, needsEdit: pupilNeedsEdit } } : {}),
    ...(trialEnabled ? { pupilChoiceTrial: { enabled: trialEnabled, assessment: trialAssessment, copyAssessment: copyTrialAssessment } } : {}),
    ...(countingChoice ? { countingTransfer: {
      criterion: countingChoice.criterion, task: countingChoice.task, assessment: trialAssessment, copyAssessment: copyTrialAssessment,
      ...(countingTiming.trim() ? { timing: countingTiming.trim() } : {}),
    } } : {}),
    ...(hasRequestWork ? { observationRequest } : {}),
    ...(planAtAnalysis !== undefined ? { planAtAnalysis } : {}) };

  async function analyse(fromObservations = false) {
    const usingObservations = fromObservations || !!reuse || useAnnualSources;
    if (sourceChanged || (fromObservations ? !reuseSignature : changedReuse || !canAnalyse)) return;
    if (dateField) {
      const date = normalizeSchoolDate(answer);
      setDateInvalid(!date);
      if (date) {
        setError('');
        setProposal(date);
      } else setError(new InvalidUlisDate(step.cell.key).message);
      return;
    }
    if (direct) { setProposal(observationRecord ? manualAnswer : answer.trim()); return; }
    if (dialogueTooLong) return;
    const reuseAttempt = usingObservations ? { signature: reuseSignature, evidence: [] } : undefined;
    if (reuseAttempt) setReuse(reuseAttempt);
    setBusy(true); setError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error();
      const result = await analyseAnswer({ topic: maskedCounting ? 'Nombres et calcul' : topic, label: step.label, guidance: step.guidance,
        question: initialQuestion, turns: maskedTurns,
        ...(maskedActivity ? { priorityActivity: maskedActivity } : {}),
        ...(priorityCriterion ? { priorityCriterion } : {}),
        ...(annualField ? { annualField } : {}),
        ...(maskedFollowUp ? { context: '', followUpObservation: maskedFollowUp }
          : maskedRevision ? { context: '', planRevision: maskedRevision }
          : maskedPupilExpression ? { context: '', perspective: 'student', pupilExpression: maskedPupilExpression }
          : maskedCounting ? { context: '', countingTransfer: maskedCounting, ...(maskedTransferSource ? { transferSource: maskedTransferSource } : {}) }
          : maskedTrial ? { context: '', pupilChoiceTrial: maskedTrial, ...(maskedTransferSource ? { transferSource: maskedTransferSource } : {}) }
          : reuseAttempt ? { context: '', reusableObservations: maskedReusable }
          : annualField ? { context: '' }
          : maskedTrials ? { context: '', criterion: criterionId, diagnosticTrials: maskedTrials } : {
          context: maskedContext,
          ...(maskedNarrative ? { narrative: maskedNarrative } : {}),
          ...(step.criterion ? { criterion: step.criterion } : {}),
          ...(step.perspective ? { perspective: step.perspective } : {}),
          ...(maskedDiagnostics.length ? { diagnosticObservations: maskedDiagnostics } : {}),
          ...(maskedReviewPlan ? { reviewPlan: maskedReviewPlan } : {}),
          ...(maskedTransferSource ? { transferSource: maskedTransferSource } : {}),
          ...(maskedClassroomEvidence ? { classroomEvidence: maskedClassroomEvidence } : {}),
        }),
      }, token);
      if ('error' in result) { setError(result.error); return; }
      const reply = result.reply;
      if (reply.decision === 'ready') {
        setReviewNote(reply.teaching);
        const proposedAssessment = reply.assessment ?? '';
        setTrialAssessment(countingChoice ? formatCountingAssessment(proposedAssessment, countingTiming) : proposedAssessment);
        setCopyTrialAssessment(false);
        if (reply.position) setPosition(reply.position);
        if (reuseAttempt && reply.evidence) setReuse({ ...reuseAttempt, evidence: reply.evidence });
        setPlanAtAnalysis(planSignature);
        const summaryHeading = comparison ? 'Synthèse de la comparaison' : pupilExpression ? 'Synthèse du point de vue' : 'Synthèse et suite proposée';
        setProposal(observationRecord ? [observationRecord, summaryHeading + '\n' + reply.proposal].join('\n\n') : reply.proposal);
        return;
      }
      setHistory(turns);
      setAnswer('');
      setFollowUp(reply.question);
      setTeaching(reply.teaching);
      if (pupilExpression) setPupilNeedsEdit(true);
    } catch { setError('Connexion à l’assistant impossible. Vous pouvez réessayer ou relire votre formulation.'); }
    finally { setBusy(false); }
  }

  async function save() {
    if (!proposal?.trim() || !positionValid || changedReuse || changedPlan || sourceChanged || assessmentToSave === '') return;
    setBusy(true); setError('');
    try { await onSave(proposal.trim(), criterion ? position : undefined,
      countingChoice ? countingFinding?.expected : trialActive ? pupilChoiceTrial?.expected : reuse ? reusableObservations?.expected : undefined,
      assessmentToSave); }
    catch (issue) {
      setDateInvalid(issue instanceof InvalidUlisDate);
      setError(issue instanceof Error && ['InvalidUlisDate', 'UlisCellAlreadyFilled', 'UlisCellChanged', 'UlisPriorityChanged', 'PriorityFollowUpChanged'].includes(issue.name) ? issue.message
        : 'L’enregistrement a échoué. Votre proposition est disponible pour réessayer.');
    }
    finally { setBusy(false); }
  }

  function chooseTransferTrial(counting?: CountingTransferChoice, pupil = false) {
    setCountingChoice(counting);
    setTrialEnabled(pupil);
    setTrialAssessment('');
    setCopyTrialAssessment(false);
    setAnswer(fullAnswer);
    setHistory([]);
    setFollowUp('');
    setTeaching('');
    setError('');
    if (!counting && dictationTarget === 'countingTiming') setDictationTarget('answer');
  }

  async function pause(navigate = onPause) {
    setBusy(true);
    setError('');
    try {
      await navigate(draftSnapshot);
    } catch (issue) {
      setError(issue instanceof Error && ['InterviewDraftConflict', 'InterviewDraftTooLarge'].includes(issue.name) ? issue.message
        : 'Le brouillon n’a pas pu être enregistré. Votre réponse reste disponible ici.');
    } finally { setBusy(false); }
  }

  const locked = busy || recording;
  function setTrialField(index: number, field: keyof DiagnosticTrial, value: string) {
    setTrials(previous => index === 0
      ? [{ ...previous[0], [field]: value }, previous[1]]
      : [previous[0], { ...previous[1], [field]: value }]);
  }

  function appendDictation(text: string) {
    const append = (value: string) => [value.trimEnd(), text].filter(Boolean).join(' ');
    const additionalClassroomTarget = additionalClassroomTargets.find(item => item.id === dictationTarget);
    if (additionalClassroomTarget) {
      const { index, field } = additionalClassroomTarget;
      setClassroom(previous => ({ ...previous, additional: previous.additional?.map((item, order) =>
        order === index ? { ...item, [field]: field === 'assessmentDifference'
          ? append(item[field] ?? '').slice(0, classroomEvidenceFields.assessmentDifference.limit) : append(item[field] ?? '') } : item) }));
    } else if (classroomEnabled && dictationTarget === 'classroomDifference') {
      setClassroom(previous => ({ ...previous, assessmentDifference:
        append(previous.assessmentDifference ?? '').slice(0, classroomEvidenceFields.assessmentDifference.limit) }));
    } else if (classroomEnabled && (dictationTarget === 'classroom' || dictationTarget === 'classroomSupport')) {
      const field = dictationTarget === 'classroom' ? 'observation' : 'supportUsed';
      setClassroom(previous => ({ ...previous, [field]: append(previous[field] ?? '') }));
    } else if (pupilEnabled && dictationTarget === 'pupil') {
      setPupil(previous => ({ ...previous, response: append(previous.response) }));
      setPupilNeedsEdit(false);
    } else if (requestEditorVisible && dictationTarget === 'observationReport') {
      setObservationRequest(previous => ({ ...previous, note: append(previous.note ?? '') }));
    } else if (countingChoice && dictationTarget === 'countingTiming') {
      setCountingTiming(value => append(value).slice(0, countingTransferTimingLimit));
    } else if (comparisonEnabled && (dictationTarget === '0' || dictationTarget === '1')) {
      const index = Number(dictationTarget);
      setTrials(previous => index === 0
        ? [{ ...previous[0], observation: append(previous[0].observation) }, previous[1]]
        : [previous[0], { ...previous[1], observation: append(previous[1].observation) }]);
    } else {
      setAnswer(append);
      if (dateInvalid) { setDateInvalid(false); setError(''); }
    }
  }

  function toggleObservationPanel(panel: 'request' | 'report') {
    setObservationPanel(previous => previous === panel ? null : panel);
    if (dictationTarget === 'observationReport') setDictationTarget('answer');
  }
  function resetReuse() {
    setReuse(undefined);
    setProposal(null);
    setFollowUp('');
    setTeaching('');
    setReviewNote('');
    setError('');
  }
  function editAnswer(value: string) {
    if (proposal === null) setAnswer(value);
    else setProposal(value);
    if (dateInvalid) {
      setError('');
      setDateInvalid(false);
    }
  }

  if (revisionPlan && showRevisionPlan) {
    const withRevisionPlan = (plan: RevisionPlanDraft): QuestionDraft => ({ ...draftSnapshot, revisionPlan: plan });
    return <InterviewRevisionPlan source={revisionPlan} student={student} draft={revisionPlanDraft} analysisAvailable={!local}
      onBack={plan => { setRevisionPlanDraft(plan); setShowRevisionPlan(false); }}
      onPause={plan => onPause(withRevisionPlan(plan))}
      onReview={onReviewBeforeExport && (plan => onReviewBeforeExport(withRevisionPlan(plan)))} />;
  }

  const fillsCurrentStep = revisionPlan && ['ulis', 'transfer', 'assessment'].some(field => field === step.planField);

  return <section className="space-y-5 rounded-lg border bg-card p-5" aria-labelledby="interview-question">
    {revisionPlan && (revisionPlanDraft || !fillsCurrentStep ||
      (!answer.trim() && !history.length && !reviewingProposal && !trialActive && !countingChoice)) &&
      <Button type="button" className="h-auto max-w-full whitespace-normal text-left" variant="outline" disabled={locked}
        onClick={() => setShowRevisionPlan(true)}>
        {revisionPlanDraft ? 'Reprendre les actions et l’évaluation de la priorité' : 'Préparer ensemble les actions et l’évaluation'}
      </Button>}
    <div aria-live="polite">
      <p className="text-sm font-medium text-muted-foreground">{step.label}</p>
      <h2 id="interview-question" ref={heading} tabIndex={-1} className="mt-1 scroll-mt-20 text-xl font-semibold">{proposal === null ? question : 'Quelle formulation conserver dans le PPI ?'}</h2>
      <p className="mt-2">{proposal === null ? teaching || (trialActive
        ? 'Précisez le geste à observer et les aides que vous souhaitez garder pendant cet essai.' : step.guidance) : dateField
        ? 'Vérifiez le jour, le mois et l’année avant de valider.' : 'Relisez et ajustez le texte avant de l’enregistrer.'}</p>
      {reviewingProposal && reviewNote && <p className="mt-2 text-sm text-muted-foreground">{reviewNote}</p>}
    </div>
    {criterionChoices?.length && onChoosePriorityCriterion ? <div className="space-y-2 rounded border bg-muted/40 p-3 text-sm">
      <label htmlFor="priority-criterion" className="block font-medium">
        {countingChoices ? 'Quel principe de dénombrement souhaitez-vous travailler ?' : 'Que souhaitez-vous travailler en lecture ?'}
      </label>
      <select id="priority-criterion" value={priorityCriterion ?? ''} disabled={locked} className="w-full rounded border bg-background p-2"
        onChange={event => {
          const value = event.target.value;
          onChoosePriorityCriterion(isPriorityCriterion(value) ? value : undefined);
          setAnswer(fullAnswer);
          setHistory([]);
          resetReuse();
        }}>
        <option value="">Préciser la priorité dans ma réponse</option>
        {criterionChoices.map(item => <option key={item.criterion} value={item.criterion}>{priorityCriterionLabel(item.criterion)}</option>)}
      </select>
      <details>
        <summary className="cursor-pointer">{countingChoices ? 'Relire les observations par principe de Gelman' : 'Relire les deux observations de lecture'}</summary>
        <dl className="mt-2 space-y-3 [overflow-wrap:anywhere]">
          {criterionChoices.map(item => <div key={item.criterion}>
            <dt className="font-medium">{priorityCriterionLabel(item.criterion)} · {item.position}</dt>
            <dd className="whitespace-pre-wrap">{item.observation}</dd>
          </div>)}
        </dl>
      </details>
    </div> : priorityCriterion ? <p className="text-sm font-medium">{scopedDomain} · {priorityCriterionLabel(priorityCriterion)}</p> : null}
    {!!annualSources?.length && <details className="rounded border bg-muted/40 p-3 text-sm [overflow-wrap:anywhere]">
      <summary className="cursor-pointer font-medium">
        {hasAnnualAnalysis ? 'Analyse annuelle et bilans à reprendre' : 'Bilans de priorité à reprendre'} · {selectedAnnualSources.length}/{annualSources.length}
      </summary>
      {annualSources.some(source => source.classroomPending) && <p className="mt-2 text-muted-foreground">
        Vous pouvez sélectionner un essai signalé « Classe à observer » pour mentionner ce qui reste à vérifier.
      </p>}
      <fieldset disabled={locked} className="mt-2 space-y-3">
        <legend className="sr-only">Choisir les sources utilisées pour cette rubrique</legend>
        {annualSources.map(source => {
          const checked = selectedAnnualSources.some(item => item.key === source.key);
          const fullText = source.expected[source.key]?.trim();
          return <div key={source.key} className="border-t pt-2">
            <label className="flex items-start gap-2 font-medium">
              <input type="checkbox" className="mt-1" checked={checked}
                disabled={!checked && selectedAnnualSources.length >= reusableObservationLimit}
                onChange={event => {
                  const include = event.target.checked;
                  const existingKeys = selectedAnnualSources.map(item => item.key);
                  setAnnualSourceKeys(include ? [...existingKeys, source.key] : existingKeys.filter(key => key !== source.key));
                  setAnswer(fullAnswer);
                  setHistory([]);
                  resetReuse();
                }} />
              <span>{source.label}{source.earlier && <small className="block font-normal text-muted-foreground">Bilan d’une priorité révisée depuis</small>}</span>
            </label>
            <p className="ml-5 mt-1 whitespace-pre-wrap">{source.text}</p>
            {!!fullText && fullText !== source.text && <details className="ml-5 mt-2">
              <summary className="cursor-pointer font-medium">{source.kind === 'priority' ? 'Relire le bilan complet' : 'Relire l’analyse complète'}</summary>
              <p className="mt-1 whitespace-pre-wrap">{fullText}</p>
            </details>}
          </div>;
        })}
      </fieldset>
    </details>}
    {priorityActivity && <details open className="rounded border bg-muted/40 p-3 text-sm">
      <summary className="cursor-pointer">{priorityActivityLabel}</summary>
      <p className="mt-2 whitespace-pre-wrap">{priorityActivity}</p>
    </details>}
    {revision && <details open className="rounded border bg-muted/40 p-3 text-sm">
      <summary className="cursor-pointer">Texte actuellement enregistré</summary>
      <p className="mt-2 whitespace-pre-wrap">{revision.previousText || 'À renseigner'}</p>
    </details>}
    {revision && !revisionChanged && !!revision.evidence.length && <details className="rounded border bg-muted/40 p-3 text-sm">
      <summary className="cursor-pointer">Extraits de la relecture</summary>
      {revision.evidence.map(({ field, quote }, index) => <blockquote key={index} className="mt-2 border-l pl-3">
        <p className="font-medium">{reviewFieldLabels[field]}</p>{quote}
      </blockquote>)}
    </details>}
    {revisionChanged && <div className="space-y-2">
      <p role="status" className="text-sm">Le texte de cette rubrique ou l’un des passages comparés a changé. Relisez le texte enregistré avant de poursuivre.</p>
      <Button type="button" variant="outline" disabled={locked} onClick={() => {
        setAnswer(fullAnswer); setHistory([]); resetReuse(); onRefreshRevision?.();
      }}>Repartir du texte enregistré</Button>
    </div>}
    {plannedObservation && <div className="space-y-2">
      {plannedObservationChanged && <div className="space-y-2">
        <p role="status" className="text-sm">Le bilan ou la préparation a changé. Votre réponse reste disponible dans le brouillon.</p>
        {onRefreshObservation && <Button type="button" variant="outline" disabled={locked} onClick={() => {
          setAnswer(fullAnswer); setHistory([]); resetReuse(); onRefreshObservation();
        }}>Reprendre avec la préparation à jour</Button>}
      </div>}
      <details className="rounded border bg-muted/40 p-3 text-sm" open={!plannedObservationChanged}>
        <summary className="cursor-pointer">Ce qui était prévu pour cet essai</summary>
        <p className="mt-2 whitespace-pre-wrap">{formatFollowUpConditions(plannedObservation)}</p>
      </details>
      <details className="rounded border bg-muted/40 p-3 text-sm">
        <summary className="cursor-pointer">Bilan de départ</summary>
        <p className="mt-2 whitespace-pre-wrap">{plannedObservation.source.review}</p>
      </details>
    </div>}
    {updatedSinceDraft && <p role="status" className="text-sm text-muted-foreground">La trame a changé depuis ce brouillon. Relisez le dialogue et les observations enregistrées avant de valider.</p>}
    {(freshDiagnostic || updatedSinceDraft) && observation && <details className="rounded border bg-muted/40 p-3 text-sm">
      <summary className="cursor-pointer">Observation précédente</summary>
      <p className="mt-2 whitespace-pre-wrap">{observation}</p>
    </details>}
    {criterionId && <DiagnosticPreparationEditor criterion={criterionId} saved={diagnosticPreparation}
      followUp={followUp} disabled={locked} onSave={async (plan, expected) => {
        setBusy(true);
        try { await onSaveDiagnosticPreparation(criterionId, plan, expected); }
        finally { setBusy(false); }
      }} />}
    {changedReuse && <div className="space-y-2">
      <p role="status" className="text-sm">Les observations reprises ont changé. Relisez les observations enregistrées avant de refaire la proposition.</p>
      <Button type="button" variant="outline" disabled={locked} onClick={resetReuse}>Reprendre avec les observations à jour</Button>
    </div>}
    {changedPlan && reviewingProposal && <p role="status" className="text-sm">{trialActive || countingChoice
      ? 'Les repères de l’essai ont changé. Reprenez la réponse avant de la valider.'
      : 'Le plan de cette priorité a changé. Reprenez la réponse avec les repères à jour avant de la valider.'}</p>}
    {reviewingProposal && !changedReuse && !!reuse?.evidence.length && <div className="rounded border bg-muted/40 p-3 text-sm">
      <p className="font-medium">Observations utilisées</p>
      <ul className="mt-2 space-y-1">
        {reuse.evidence.map((quote, index) => {
          const source = maskedReusable.find(item => normalizeObservationQuote(item.text).includes(normalizeObservationQuote(quote)));
          return <li key={index}>
            <p className="font-medium">{source?.label ?? 'Votre réponse'}</p>
            <q className="whitespace-pre-wrap">{quote}</q>
          </li>;
        })}
      </ul>
    </div>}
    {reviewPlan && visibleReviewRows.length > 0 && <details className="rounded border bg-muted/40 p-3" open>
      <summary className="cursor-pointer">Ce que le plan prévoyait</summary>
      <dl className="mt-2 space-y-2 text-sm">{visibleReviewRows.map(field => <div key={field}>
        <dt className="font-medium">{priorityReviewPlanLabels[field]}</dt>
        <dd className="whitespace-pre-wrap">{reviewPlan[field]}</dd>
      </div>)}</dl>
    </details>}
    {transferSource && <details className="rounded border bg-muted/40 p-3" open>
      <summary className="cursor-pointer">Ce qui est travaillé en ULIS</summary>
      <dl className="mt-2 space-y-2 text-sm">
        {transferSource.objective && <div>
          <dt className="font-medium">Compétence visée</dt>
          <dd className="whitespace-pre-wrap">{transferSource.objective}</dd>
        </div>}
        {transferSource.device && <div>
          <dt className="font-medium">Action prévue dans le dispositif</dt>
          <dd className="whitespace-pre-wrap">{transferSource.device}</dd>
        </div>}
      </dl>
    </details>}
    {!!collectedPerspectives?.length && <details className="rounded border bg-muted/40 p-3" open>
      <summary className="cursor-pointer">Points de vue recueillis pour cette priorité</summary>
      <dl className="mt-2 space-y-3 text-sm">{collectedPerspectives.map(({ label, text }) => <div key={label}>
        <dt className="font-medium">{label}</dt>
        <dd className="whitespace-pre-wrap">{text}</dd>
      </div>)}</dl>
    </details>}
    {pupilChoiceTrial && !direct && !reviewingProposal && <Button type="button" variant="outline" aria-pressed={trialActive}
      disabled={locked} onClick={() => chooseTransferTrial(undefined, !trialActive)}>
      {trialActive ? 'Revenir à la préparation libre' : 'Préparer un essai du support en classe'}
    </Button>}
    {!direct && !reviewingProposal && (!!countingTransfer?.findings.length || !!countingChoice) &&
      <Button type="button" variant="outline" aria-pressed={!!countingChoice} disabled={locked} onClick={() => {
        const first = countingTransfer?.findings[0];
        chooseTransferTrial(!countingChoice && first ? { criterion: first.criterion, task: 'count' } : undefined);
      }}>{countingChoice ? 'Revenir au transfert libre' : 'Préparer une situation de dénombrement en classe'}</Button>}
    {countingChoice && <div className="space-y-3 rounded border bg-muted/40 p-3">
      {!reviewingProposal && <div className="grid gap-3 md:grid-cols-2">
        <div className="text-sm">
          <label htmlFor="counting-transfer-criterion">Principe de dénombrement à travailler</label>
          <select id="counting-transfer-criterion" className="mt-1 w-full rounded border bg-background p-2"
            value={countingFinding?.criterion ?? ''} disabled={locked}
            onChange={event => {
              const next = countingTransfer?.findings.find(item => item.criterion === event.target.value);
              if (next) chooseTransferTrial({ ...countingChoice, criterion: next.criterion });
            }}>
            {!countingFinding && <option value="" disabled>Choisir une observation disponible</option>}
            {countingTransfer?.findings.map(item => <option key={item.criterion} value={item.criterion}>{diagnosticCriteria[item.criterion].label}</option>)}
          </select>
        </div>
        <div className="text-sm">
          <label htmlFor="counting-transfer-task">Ce que l’activité demande à l’élève</label>
          <select id="counting-transfer-task" className="mt-1 w-full rounded border bg-background p-2" value={countingChoice.task} disabled={locked}
            onChange={event => chooseTransferTrial({ ...countingChoice, task: event.target.value as CountingTransferChoice['task'] })}>
            {Object.entries(countingClassroomTasks).map(([key, task]) => <option key={key} value={key}>{task.label}</option>)}
          </select>
        </div>
        <div className="text-sm md:col-span-2">
          <label htmlFor="counting-transfer-timing">Moment prévu pour l’observation (facultatif)</label>
          <input id="counting-transfer-timing" className="mt-1 w-full rounded border bg-background p-2" value={countingTiming}
            maxLength={countingTransferTimingLimit} disabled={locked} onChange={event => setCountingTiming(event.target.value)} />
        </div>
      </div>}
      {countingFinding ? <details open className="text-sm">
        <summary className="cursor-pointer">Observation reprise · {diagnosticCriteria[countingFinding.criterion].label}</summary>
        <p className="mt-2 whitespace-pre-wrap">{countingFinding.observation}</p>
      </details> : <p role="status" className="text-sm">L’observation reprise a changé. Choisissez un repère disponible pour poursuivre.</p>}
    </div>}
    {criterion && <details className="rounded border bg-muted/40 p-3">
      <summary className="cursor-pointer">Comprendre les positionnements</summary>
      <dl className="mt-2 space-y-2 text-sm">{criterion.options.map(option => <div key={option.position}>
        <dt className="font-medium">{option.position}</dt><dd>{option.cue}</dd>
      </div>)}</dl>
      <p className="mt-2 text-sm text-muted-foreground">{criterion.source.url ?
        <a className="underline" href={criterion.source.url} target="_blank" rel="noreferrer">{criterion.source.label}</a>
        : criterion.source.label}</p>
    </details>}
    {proposal === null && (references.length > 0 || step.example) && <details className="rounded border bg-muted/40 p-3">
      <summary className="cursor-pointer">Un repère pour répondre</summary>
      {references.map(reference => <p key={reference.title} className="mt-2">{reference.tip}<small className="mt-1 block">{reference.source}, {reference.locator}</small></p>)}
      {step.example && <p className="mt-2">Exemple fictif · {step.example}</p>}
    </details>}
    {proposal === null && !countingChoice && diagnosticObservations.length > 0 && <details className="rounded border bg-muted/40 p-3">
      <summary className="cursor-pointer">S’appuyer sur les observations du diagnostic</summary>
      <ul className="mt-2 space-y-3 text-sm">
        {diagnosticObservations.map(item => {
          const intervention = diagnosticIntervention(item);
          const source = diagnosticInterventionSource(item.criterion);
          return <li key={item.criterion} className="border-t pt-2">
            <p className="font-medium">{diagnosticCriteria[item.criterion].label} · {item.position}</p>
            <p className="mt-1 whitespace-pre-wrap">{item.observation}</p>
            {intervention && <>
              {(step.planField === 'need' || step.planField === 'ulis' || step.planField === 'transfer') &&
                <p className="mt-2"><strong>Piste à essayer. </strong>{step.planField === 'transfer' && 'Cherchez une activité de classe où reprendre ce geste. '}{intervention.activity}</p>}
              <p className="mt-1">{intervention.indicator}</p>
              {source.url ? <a className="mt-1 block underline" href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
                : <p className="mt-1 text-muted-foreground">{source.label}</p>}
              {source.cappei && <p className="text-muted-foreground">{source.cappei}</p>}
            </>}
          </li>;
        })}
      </ul>
    </details>}
    {narrative && !step.direct && <details>
      <summary className="cursor-pointer">Relire mon récit initial</summary>
      <p className="mt-2 whitespace-pre-wrap text-sm">{narrative}</p>
    </details>}
    {history.length > 0 && <details>
      <summary className="cursor-pointer">Relire l’échange</summary>
      <ol className="mt-2 space-y-3 text-sm">{(proposal === null ? history : turns).map((turn, index) => <li key={index}>
        <p className="font-medium">{turn.question}</p><p className="whitespace-pre-wrap">{turn.answer}</p>
      </li>)}</ol>
    </details>}
    {criterion && reviewingProposal && <div>
      <label htmlFor="interview-position" className="mb-1 block font-medium">Positionnement à enregistrer</label>
      <select id="interview-position" className="w-full rounded-md border p-2" value={position} disabled={busy}
        onChange={event => setPosition(event.target.value)}>
        <option value="">Choisir un positionnement</option>
        {criterion.options.map(option => <option key={option.position}>{option.position}</option>)}
      </select>
      <p className="mt-2 text-sm text-muted-foreground">Vérifiez que le positionnement correspond aux faits et aux aides décrits.</p>
    </div>}
    {criterion && !reviewingProposal && savedPosition && <p className="text-sm text-muted-foreground">Positionnement enregistré · {savedPosition}</p>}
    {criterion && !reviewingProposal && <Button type="button" variant="outline" aria-expanded={comparisonEnabled}
      aria-controls={comparisonEnabled ? 'diagnostic-trials-editor' : undefined} disabled={locked}
      onClick={() => { setComparisonEnabled(value => !value); setDictationTarget('answer'); setError(''); }}>
      {comparisonEnabled ? 'Revenir à la réponse libre' : readingModes ? 'Comparer les deux lectures' : 'Décrire deux essais'}
    </Button>}
    {comparisonEnabled && !reviewingProposal && <DiagnosticTrialsEditor trials={trials} disabled={locked} readingModes={readingModes} onEdit={setTrialField} />}
    {step.priorityReview && !reviewingProposal && <Button type="button" variant="outline" aria-expanded={classroomEnabled}
      aria-controls={classroomEnabled ? 'classroom-evidence-editor' : undefined} disabled={locked}
      onClick={() => { setClassroomEnabled(value => !value); setDictationTarget('answer'); setError(''); }}>
      {classroomEnabled ? 'Revenir à la réponse libre' : 'Relever la réutilisation en classe'}
    </Button>}
    {classroomEnabled && classroom.status === 'observed' && !reviewingProposal && pendingClassroom?.note &&
      <p className="whitespace-pre-wrap text-sm"><strong>Observation reportée. </strong>{pendingClassroom.note}</p>}
    {pendingClassroom?.previous && <details className="rounded border bg-muted/40 p-3 text-sm">
      <summary className="cursor-pointer font-medium">{classroomHistoryHeading}</summary>
      <p className="mt-2 whitespace-pre-wrap">{pendingClassroom.previous}</p>
    </details>}
    {classroomEnabled && !reviewingProposal && <ClassroomEvidenceEditor value={classroom} assessment={reviewPlan?.assessment || undefined} disabled={locked} onChange={value => {
      const currentExtra = additionalClassroomTargets.find(item => item.id === dictationTarget);
      if (value.status === 'pending' || (value.additional?.length ?? 0) !== (classroom.additional?.length ?? 0) ||
        (dictationTarget === 'classroomDifference' && !assessmentDifferenceRequired(value.assessmentComparison)) ||
        (currentExtra?.field === 'assessmentDifference' && !assessmentDifferenceRequired(value.additional?.[currentExtra.index]?.assessmentComparison))) {
        setDictationTarget('answer');
      }
      setClassroom(value);
    }} />}
    {step.perspective === 'student' && !reviewingProposal && <Button type="button" variant="outline"
      aria-expanded={pupilEnabled} aria-controls={pupilEnabled ? 'pupil-expression-editor' : undefined} disabled={locked}
      onClick={() => { setPupilEnabled(value => !value); setDictationTarget('answer'); setError(''); }}>
      {pupilEnabled ? 'Revenir à la réponse libre' : 'Décrire la réponse de l’élève'}
    </Button>}
    {pupilEnabled && !reviewingProposal && <PupilExpressionEditor value={pupil} disabled={locked} onChange={value => {
      setPupil(value); setPupilNeedsEdit(false);
    }} />}
    {canPrepareRequest && !reviewingProposal && <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" aria-expanded={observationPanel === 'request'}
        aria-controls={observationPanel === 'request' ? 'observation-request-editor' : undefined} disabled={locked}
        onClick={() => toggleObservationPanel('request')}>
        {observationPanel === 'request' ? 'Masquer la demande d’observation' : 'Préparer une demande d’observation'}
      </Button>
      <Button type="button" variant="outline" aria-expanded={observationPanel === 'report'}
        aria-controls={observationPanel === 'report' ? 'observation-request-editor' : undefined} disabled={locked}
        onClick={() => toggleObservationPanel('report')}>
        {observationPanel === 'report' ? 'Masquer le retour' : 'Consigner un retour d’observation'}
      </Button>
    </div>}
    {requestEditorVisible && <ObservationRequestEditor showMessage={observationPanel === 'request'}
      suggestedMessage={mask(observationRequestMessage({ question: step.question, followUp,
        preparation: plannedObservation ?? diagnosticPreparation ?? (!followUp && criterionId ? diagnosticPreparationExamples[criterionId] : undefined) }))}
      value={observationRequest} disabled={locked} onChange={setObservationRequest} onInsert={text => {
        setAnswer(previous => [previous.trim(), text].filter(Boolean).join('\n\n'));
        setError('');
        setDictationTarget('answer');
        document.getElementById(dictationFieldIds.answer)?.focus();
      }} />}
    <InterviewDocumentFindings findings={documentFindings}
      onUse={!locked && !reviewingProposal && !step.direct && !dateField && !step.cell.options && !criterionId && !step.priorityReview &&
        !plannedObservation && !revision && !annualField && !step.perspective && !trialActive && !countingChoice ? finding => {
        setAnswer(previous => [previous.trim(), formatDocumentFinding(finding)].filter(Boolean).join('\n\n'));
        setError('');
        setDictationTarget('answer');
        document.getElementById(dictationFieldIds.answer)?.focus();
      } : undefined} />
    <label htmlFor="interview-answer" className="block font-medium">{proposal === null
      ? comparisonEnabled || pupilEnabled ? 'Précision complémentaire' : classroomEnabled ? 'Vos autres observations et la suite prévue' : 'Votre réponse'
      : 'Texte à enregistrer'}</label>
    {dateField ? <Input id="interview-answer" value={proposal ?? answer} disabled={busy} placeholder="JJ/MM/AAAA"
      aria-invalid={dateInvalid} aria-describedby={dateInvalid ? 'interview-date-error' : 'interview-date-hint'}
      onChange={e => editAnswer(e.target.value)} />
    : step.cell.options ? <select id="interview-answer" className="w-full rounded-md border p-2" value={proposal ?? answer}
      disabled={busy} onChange={e => editAnswer(e.target.value)}>
      <option value="">Choisir un positionnement</option>
      {step.cell.options.map(option => <option key={option}>{option}</option>)}
    </select> : <Textarea id="interview-answer" rows={4} value={proposal ?? answer} disabled={busy}
      onChange={e => editAnswer(e.target.value)} />}
    {dateField && !dateInvalid && <p id="interview-date-hint" className="text-sm text-muted-foreground">{ulisDateHint}</p>}
    {(comparisonEnabled || pupilEnabled || (classroomEnabled && classroom.status === 'observed') || requestEditorVisible || !!countingChoice) && !reviewingProposal && <div>
      <label htmlFor="interview-dictation-target" className="block text-sm font-medium">Champ à dicter</label>
      <select id="interview-dictation-target" value={dictationTarget} disabled={locked}
        onChange={event => setDictationTarget(event.target.value)}
        className="rounded border bg-background p-2 text-sm">
        <option value="answer">{countingChoice ? 'Votre réponse' : 'Précision complémentaire'}</option>
        {comparisonEnabled ? <>
          <option value="0">{readingModes ? 'Compréhension après lecture par l’élève' : 'Observation du premier essai'}</option>
          <option value="1">{readingModes ? 'Compréhension après lecture par l’adulte' : 'Observation du second essai'}</option>
        </> : classroomEnabled && classroom.status === 'observed' && <>
          <option value="classroom">Observation en classe</option>
          {classroom.supportUsed !== undefined && <option value="classroomSupport">Aides utilisées et interventions</option>}
          {assessmentDifferenceRequired(classroom.assessmentComparison) && <option value="classroomDifference">Écart avec l’évaluation prévue</option>}
          {additionalClassroomTargets.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </>}
        {pupilEnabled && <option value="pupil">Ce que l’élève a dit, montré ou choisi</option>}
        {requestEditorVisible && <option value="observationReport">Observation transmise</option>}
        {countingChoice && <option value="countingTiming">Moment prévu pour l’observation</option>}
      </select>
    </div>}
    {!step.cell.options && proposal === null && <InterviewDictation active={recording} setActive={setRecording}
      disabled={busy} onKeyboard={() => document.getElementById(dictationFieldIds[dictationTarget] ?? dictationTarget)?.focus()}
      append={appendDictation} />}
    {reviewingProposal && (trialActive || countingChoice) && (trialAssessment || copyTrialAssessment) && <div className="space-y-2 rounded border bg-muted/40 p-3 text-sm">
      {canCopyTrialAssessment ? <>
        <label className="flex items-start gap-2 font-medium">
          <input type="checkbox" className="mt-1" checked={copyTrialAssessment} disabled={busy}
            onChange={event => setCopyTrialAssessment(event.target.checked)} />
          <span>Reprendre aussi le geste dans la rubrique Évaluation</span>
        </label>
        {copyTrialAssessment ? <>
          <label htmlFor="trial-assessment">Évaluation à enregistrer</label>
          <Textarea id="trial-assessment" value={trialAssessment} disabled={busy} rows={3}
            onChange={event => setTrialAssessment(event.target.value)} />
        </> : <p className="whitespace-pre-wrap">{trialAssessment}</p>}
      </> : <>
        <p>Évaluation déjà enregistrée. Vous pouvez l’ajuster depuis la relecture du PPI.</p>
        <p className="whitespace-pre-wrap">{trialAssessment}</p>
      </>}
    </div>}
    {!direct && proposal === null && <>
      <p className="text-sm text-muted-foreground">Désignez les personnes par leur rôle dans les observations à analyser.</p>
      {!reuse && !!reuseSignature && !turns.length && !followUp && <InterviewPayloadPreview
        title="Vérifier les observations à transmettre à OpenAI"
        sections={[
          { label: reuseLabel, text: reusablePreview },
          { label: priorityActivityLabel, text: maskedActivity },
          { label: 'Critère retenu', text: priorityCriterion && priorityCriterionLabel(priorityCriterion) },
        ]} />}
      {(reuse || !!answer.trim() || !reuseSignature) && <InterviewPayloadPreview sections={[
        { label: priorityActivityLabel, text: maskedActivity },
        { label: 'Critère retenu', text: priorityCriterion && priorityCriterionLabel(priorityCriterion) },
        { label: 'Votre réponse', text: answer.trim() ? maskedTurns.at(-1)?.answer : undefined },
        { label: 'Échanges précédents', text: (answer.trim() ? maskedTurns.slice(0, -1) : maskedTurns).map(turn => turn.question + '\n' + turn.answer).join('\n\n') },
        ...(maskedCounting ? [
          { label: diagnosticCriteria[maskedCounting.criterion].label + ' · ' + maskedCounting.position, text: maskedCounting.observation },
          { label: 'Moment prévu pour l’observation', text: maskedCounting.timing },
          { label: 'Ce qui est travaillé en ULIS', text: maskedTransferSource &&
            [maskedTransferSource.objective, maskedTransferSource.device].filter(Boolean).join('\n\n') },
        ] : maskedTrial ? [
          { label: 'Point de vue de l’élève', text: maskedTrial.choice },
          { label: 'Regards des adultes', text: maskedTrial.adults },
          { label: 'Ce qui est travaillé en ULIS', text: maskedTransferSource &&
            [maskedTransferSource.objective, maskedTransferSource.device].filter(Boolean).join('\n\n') },
        ] : pupilEnabled ? [{ label: 'Réponse de l’élève en situation', text: maskedPupilExpression && formatPupilExpression(maskedPupilExpression) }]
          : maskedFollowUp ? [
          { label: 'Bilan de départ', text: maskedFollowUp.previousReview },
          { label: 'Ce qui était prévu pour cet essai', text: formatFollowUpConditions(maskedFollowUp.preparation) },
        ] : maskedRevision ? [
          { label: 'Texte enregistré', text: maskedRevision.previousText },
          { label: 'Question de la relecture', text: maskedRevision.question },
          { label: 'Extraits comparés', text: maskedRevision.evidence.map(({ field, quote }) =>
            reviewFieldLabels[field] + '\n' + quote).join('\n\n') },
        ] : reuse || useAnnualSources ? [{ label: reuseLabel, text: reusablePreview }]
          : comparisonEnabled ? [{ label: 'Deux essais observés', text: maskedTrials && formatDiagnosticTrials(maskedTrials, criterionId) }] : [
          { label: 'Récit initial', text: annualField ? undefined : maskedNarrative },
          { label: 'Repères repris du PPI', text: annualField ? undefined : maskedContext },
          { label: 'Observations diagnostiques', text: maskedDiagnostics.map(item =>
            diagnosticCriteria[item.criterion].label + ' · ' + item.position + '\n' + item.observation).join('\n\n') },
          { label: 'Ce que le plan prévoyait', text: maskedReviewPlan && reviewRows.map(field =>
            priorityReviewPlanLabels[field] + ' — ' + maskedReviewPlan[field]).join('\n\n') },
          { label: 'Ce qui est travaillé en ULIS', text: maskedTransferSource &&
            [maskedTransferSource.objective, maskedTransferSource.device].filter(Boolean).join('\n\n') },
          { label: 'Relevé de classe', text: maskedClassroomEvidence && formatClassroomEvidence(maskedClassroomEvidence) },
        ]),
      ]} />}
    </>}
    {error && <p id={dateInvalid ? 'interview-date-error' : undefined} role="alert" className="text-destructive">{error}</p>}
    {dialogueTooLong && proposal === null && <p role="status">L’échange dépasse la longueur analysable. Vous pouvez réunir vos réponses dans un texte plus court.</p>}
    {dialogueTooLong && history.length > 0 && proposal === null && <Button type="button" variant="outline" disabled={locked} onClick={() => {
      setAnswer(fullAnswer); setHistory([]); setFollowUp(''); setTeaching(''); setError('');
    }}>Réunir mes réponses</Button>}
    <div className="flex flex-wrap gap-2">
      {proposal === null ? <>
        {!direct && reuseSignature && !turns.length && !followUp && <Button type="button" disabled={locked || changedReuse}
          onClick={() => analyse(true)}>{busy && reuse ? 'Analyse en cours…'
            : hasAnnualAnalysis ? 'Préparer un ajustement à partir des sources'
              : annualField ? 'Proposer à partir des bilans de priorité' : 'Proposer à partir des observations'}</Button>}
        <Button type="button" className="max-md:w-full" variant={reuseSignature && !turns.length && !followUp ? 'outline' : 'default'}
          disabled={locked || !canAnalyse || dialogueTooLong || changedReuse || sourceChanged}
          onClick={() => analyse()}>{busy && canAnalyse ? 'Analyse en cours…'
            : comparisonEnabled ? direct ? 'Relire les deux essais' : 'Analyser les deux essais'
              : classroomEnabled ? direct ? 'Relire le bilan' : 'Analyser le bilan'
                : pupilEnabled ? direct ? 'Relire le point de vue' : 'Analyser le point de vue'
                : canStartFromNarrative ? 'Analyser ce critère à partir du récit'
                  : direct ? 'Relire ma réponse' : useAnnualSources
                    ? hasAnnualAnalysis ? 'Analyser avec les sources retenues' : 'Analyser avec les bilans de priorité'
                    : 'Analyser ma réponse'}</Button>
        {!direct && <Button type="button" variant="outline" disabled={locked || sourceChanged || !manualAnswer || ((comparisonEnabled || classroomEnabled || pupilEnabled) && !observationRecord)} onClick={() => {
          setReuse(undefined); setPlanAtAnalysis(undefined); setTrialAssessment(''); setCopyTrialAssessment(false);
          setProposal(manualAnswer); setError('');
        }}>Utiliser mes mots</Button>}
      </> : <>
        <Button type="button" className="max-md:w-full" disabled={busy || !proposal.trim() || !positionValid || changedReuse || changedPlan || sourceChanged || assessmentToSave === ''} onClick={save}>{busy ? 'Enregistrement…' : 'Valider et enregistrer'}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => {
          setProposal(null); setReviewNote(''); setPlanAtAnalysis(undefined); setTrialAssessment(''); setCopyTrialAssessment(false);
          setError(''); setDateInvalid(false);
        }}>Reprendre la réponse</Button>
      </>}
      <Button type="button" variant="ghost" disabled={locked} onClick={() => onDefer(draftSnapshot)}>{revision ? 'Reprendre la correction plus tard' : step.optional ? 'Passer cette étape' : 'À observer plus tard'}</Button>
      {onDeferSection && <Button type="button" variant="ghost" disabled={locked}
        onClick={() => onDeferSection(draftSnapshot)}>Reporter le reste de cette section</Button>}
      {onEditNarrative && proposal === null && <Button type="button" variant="outline" disabled={locked}
        onClick={() => onEditNarrative(draftSnapshot)}>{narrative ? 'Compléter le récit' : 'Ajouter un récit'}</Button>}
      {onReviewSummary && <Button type="button" variant="outline" disabled={locked} onClick={() => onReviewSummary(draftSnapshot)}>Voir le récapitulatif du bilan</Button>}
      <Button type="button" variant="outline" disabled={locked} onClick={() => pause()}>Enregistrer le brouillon et quitter</Button>
      {onReviewBeforeExport && <Button type="button" variant="outline" disabled={locked} onClick={() => pause(onReviewBeforeExport)}>
        Relire avant export
      </Button>}
      <Button type="button" variant="ghost" disabled={locked}
        onClick={() => onExit(!!answer.trim() || history.length > 0 || proposal !== null || !!reuse || hasTrialNotes ||
          hasClassroomDraft || hasPupilDraft || hasRequestWork || !!countingChoice || !!revisionPlanDraft ||
          !!annualSourceKeys)}>Revenir au parcours</Button>
    </div>
  </section>;
}
