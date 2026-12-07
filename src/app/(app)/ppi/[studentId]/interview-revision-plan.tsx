'use client';

import { useEffect, useRef, useState } from 'react';
import { prepareRevisionPlan } from '@/ai/interview/prepare-revision-plan';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { auth } from '@/lib/firebase';
import { interviewTextMask } from '@/lib/interview-privacy';
import { reviewFieldLabels } from '@/lib/interview-review';
import { priorityCriterionLabel, type PriorityCriterion } from '@/lib/ppi-diagnostic-criteria';
import { revisionPlanAnalysisSchema, revisionPlanAnswerLimit, revisionPlanFields, revisionPlanTextLimit, revisionPlanTurnsLimit,
  type RevisionPlanDraft, type RevisionPlanField, type RevisionPlanValues } from '@/lib/interview-revision-plan';
import { followUpExcerpt } from '@/lib/priority-follow-up';
import type { Student } from '@/types';
import { InterviewDictation } from './interview-dictation';
import { InterviewPayloadPreview } from './interview-payload-preview';

const initialQuestion = 'Quelle activité prévoyez-vous en ULIS, et comment l’élève pourra-t-il réutiliser ce geste en classe ?';
const initialGuidance = 'Situez les deux activités, dites quelle aide restera disponible et indiquez ce que vous pourrez observer pour faire le point. Une phrase par élément suffit.';
const planLabels = ['objective', ...revisionPlanFields] as const;
const manualGuidance: Record<RevisionPlanField, string> = {
  device: 'Décrivez l’activité en ULIS, la procédure travaillée et l’aide disponible.',
  transfer: 'Indiquez dans quelle activité de la classe l’élève réutilisera le geste et qui pourra mettre l’aide à sa disposition.',
  assessment: 'Précisez le geste, la parole ou la production à relever, avec les aides et les conditions prévues.',
};

export interface RevisionPlanSource {
  domain: string;
  priorityCriterion?: PriorityCriterion;
  fields: RevisionPlanValues & { objective: string };
  expected: Record<string, string>;
  onSave: (values: Partial<RevisionPlanValues>, expected: Record<string, string>) => Promise<void>;
}

async function sourceVersion(source: RevisionPlanSource) {
  const text = JSON.stringify([source.domain, source.priorityCriterion, Object.entries(source.expected).sort()]);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function InterviewRevisionPlan({ source, student, draft, analysisAvailable, onBack, onPause, onReview }: {
  source: RevisionPlanSource;
  student: Student;
  draft?: RevisionPlanDraft;
  analysisAvailable: boolean;
  onBack: (draft?: RevisionPlanDraft) => void;
  onPause: (draft: RevisionPlanDraft) => Promise<void>;
  onReview?: (draft: RevisionPlanDraft) => Promise<void>;
}) {
  const [answer, setAnswer] = useState(draft?.answer ?? '');
  const [turns, setTurns] = useState<RevisionPlanDraft['turns']>(draft?.turns ?? []);
  const [question, setQuestion] = useState(draft?.question || initialQuestion);
  const [guidance, setGuidance] = useState(draft?.guidance || initialGuidance);
  const [proposal, setProposal] = useState(draft?.proposal);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [manualSourceChanged, setManualSourceChanged] = useState(false);
  const [dictationTarget, setDictationTarget] = useState<RevisionPlanField>();
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const mask = interviewTextMask(student);
  const locked = busy || recording;
  const missing = revisionPlanFields.filter(key => !source.fields[key].trim());
  const dialogue = answer.trim() ? [...turns, { question, answer }] : turns;
  const maskedFields = {
    objective: followUpExcerpt(mask(source.fields.objective), revisionPlanTextLimit),
    device: followUpExcerpt(mask(source.fields.device), revisionPlanTextLimit),
    transfer: followUpExcerpt(mask(source.fields.transfer), revisionPlanTextLimit),
    assessment: followUpExcerpt(mask(source.fields.assessment), revisionPlanTextLimit),
  };
  const maskedDialogue = dialogue.map(turn => ({
    question: followUpExcerpt(mask(turn.question), 800),
    answer: followUpExcerpt(mask(turn.answer), revisionPlanAnswerLimit),
  }));
  const analysis = revisionPlanAnalysisSchema.safeParse({ domain: source.domain, priorityCriterion: source.priorityCriterion, ...maskedFields, turns: maskedDialogue });
  const selection = proposal ? missing.filter(key => proposal.manual ? proposal.fields[key].trim() : proposal.selected.includes(key)) : [];
  const manualTarget = dictationTarget && missing.includes(dictationTarget) ? dictationTarget : missing[0];
  const snapshot = { answer, turns, question, guidance, ...(proposal ? { proposal } : {}) };
  const hasWork = !!(answer.trim() || turns.length || proposal);
  useEffect(() => { heading.current?.focus(); }, [question, proposal === undefined]);

  async function analyse() {
    if (locked || !analysis.success || !answer.trim()) return;
    setBusy(true);
    setError('');
    try {
      const version = await sourceVersion(source);
      const token = await auth.currentUser?.getIdToken();
      if (!token) { setError('Reconnectez-vous pour utiliser l’assistant.'); return; }
      const result = await prepareRevisionPlan(analysis.data, token);
      if ('error' in result) { setError(result.error); return; }
      const { question: next, guidance: hint, ...fields } = result.reply;
      if (next) {
        setTurns(dialogue);
        setAnswer('');
        setQuestion(next);
        setGuidance(hint);
      } else {
        setProposal({ fields, selected: missing, version });
      }
    } catch { setError('L’analyse a échoué. Votre réponse reste disponible ici.'); }
    finally { setBusy(false); }
  }

  async function save() {
    if (locked || !proposal || !selection.length || selection.some(key => !proposal.fields[key].trim())) return;
    setBusy(true);
    setError('');
    try {
      if (await sourceVersion(source) !== proposal.version) {
        setManualSourceChanged(!!proposal.manual);
        setError(proposal.manual ? 'La compétence ou une rubrique du plan a changé. Relisez le plan affiché avant de reprendre votre saisie.'
          : 'La compétence ou une rubrique du plan a changé. Reprenez l’analyse avec le plan à jour.');
        return;
      }
      const values = Object.fromEntries(selection.map(key => [key, proposal.fields[key].trim()]));
      await source.onSave(values, source.expected);
      onBack();
    } catch (issue) {
      setError(issue instanceof Error && ['UlisCellChanged', 'UlisCellAlreadyFilled', 'UlisPriorityChanged'].includes(issue.name)
        ? issue.message : 'Le plan n’a pas pu être enregistré. Vos formulations restent disponibles ici.');
    } finally { setBusy(false); }
  }

  async function editManually() {
    setBusy(true);
    setError('');
    try {
      const version = await sourceVersion(source);
      setProposal(previous => ({ fields: previous?.manual ? previous.fields : { device: '', transfer: '', assessment: '' },
        selected: [], version, manual: true }));
      setManualSourceChanged(false);
    } catch { setError('La saisie du plan n’a pas pu être ouverte. Vos précisions restent disponibles.'); }
    finally { setBusy(false); }
  }

  function editField(key: RevisionPlanField, value: string) {
    setProposal(previous => previous && { ...previous, fields: { ...previous.fields, [key]: value } });
  }

  async function pause(navigate = onPause) {
    setBusy(true);
    setError('');
    try { await navigate(snapshot); }
    catch (issue) {
      setError(issue instanceof Error && ['InterviewDraftConflict', 'InterviewDraftTooLarge'].includes(issue.name)
        ? issue.message : 'Le brouillon n’a pas pu être enregistré. Vos réponses restent disponibles ici.');
    } finally { setBusy(false); }
  }

  function select(key: RevisionPlanField, checked: boolean) {
    setProposal(previous => previous && {
      ...previous,
      selected: checked ? [...previous.selected, key] : previous.selected.filter(selected => selected !== key),
    });
  }

  return <section className="space-y-4 rounded-lg border bg-card p-5" aria-labelledby="revision-plan-heading">
    <p className="text-sm font-medium text-muted-foreground">Actions et évaluation de la priorité</p>
    {source.priorityCriterion && <p className="text-sm">{source.domain} · {priorityCriterionLabel(source.priorityCriterion)}</p>}
    <h2 id="revision-plan-heading" ref={heading} tabIndex={-1} className="text-xl font-semibold">
      {proposal?.manual ? 'Renseigner les actions et l’évaluation' : proposal ? 'Quelles formulations souhaitez-vous reprendre ?' : question}
    </h2>
    <dl className="space-y-2 rounded border bg-muted/40 p-3 text-sm [overflow-wrap:anywhere]">
      {planLabels.filter(key => source.fields[key].trim()).map(key => <div key={key}>
        <dt className="font-medium">{reviewFieldLabels[key]}</dt>
        <dd className="whitespace-pre-wrap">{source.fields[key]}</dd>
      </div>)}
    </dl>
    {proposal ? <>
      {proposal.manual && dialogue.length > 0 && <details className="rounded border p-3 text-sm">
        <summary className="cursor-pointer">Vos précisions déjà saisies</summary>
        <p className="mt-2 whitespace-pre-wrap">{dialogue.map(turn => turn.answer).join('\n\n')}</p>
      </details>}
      {missing.map(key => <div key={key} className="space-y-1">
        <label className="flex items-center gap-2 font-medium" htmlFor={`revision-plan-${key}`}>
          {reviewFieldLabels[key]}
        </label>
        {proposal.manual && <p id={`revision-plan-hint-${key}`} className="text-sm text-muted-foreground">{manualGuidance[key]}</p>}
        <Textarea id={`revision-plan-${key}`} aria-describedby={proposal.manual ? `revision-plan-hint-${key}` : undefined}
          rows={3} value={proposal.fields[key]} disabled={locked} maxLength={revisionPlanTextLimit}
          onFocus={proposal.manual ? () => setDictationTarget(key) : undefined}
          onChange={event => editField(key, event.target.value)} />
        {!proposal.manual && <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={selection.includes(key)} disabled={busy}
            onChange={event => select(key, event.target.checked)} />
          <span>Enregistrer {reviewFieldLabels[key].toLocaleLowerCase('fr')}</span>
        </label>}
      </div>)}
      {proposal.manual && manualTarget && <div className="space-y-2">
        <label htmlFor="revision-plan-dictation-target" className="block text-sm font-medium">Champ à dicter</label>
        <select id="revision-plan-dictation-target" value={manualTarget} disabled={locked} className="w-full rounded border bg-background p-2"
          onChange={event => setDictationTarget(event.target.value as RevisionPlanField)}>
          {missing.map(key => <option key={key} value={key}>{reviewFieldLabels[key]}</option>)}
        </select>
        <InterviewDictation active={recording} setActive={setRecording} disabled={busy}
          onKeyboard={() => document.getElementById(`revision-plan-${manualTarget}`)?.focus()}
          append={text => setProposal(previous => previous?.manual ? { ...previous, fields: { ...previous.fields,
            [manualTarget]: [previous.fields[manualTarget].trimEnd(), text].filter(Boolean).join(' ').slice(0, revisionPlanTextLimit),
          } } : previous)} />
      </div>}
      <Button type="button" disabled={locked || manualSourceChanged || !selection.length || selection.some(key => !proposal.fields[key].trim())} onClick={save}>
        {busy ? 'Enregistrement en cours…' : proposal.manual ? 'Enregistrer les rubriques renseignées' : 'Enregistrer les rubriques cochées'}
      </Button>
      {manualSourceChanged && <Button type="button" variant="outline" className="ml-0 sm:ml-2" disabled={locked}
        onClick={() => void editManually()}>Reprendre avec le plan à jour</Button>}
      {!proposal.manual && <Button type="button" variant="outline" className="ml-0 sm:ml-2" disabled={locked} onClick={() => {
        setProposal(undefined);
        setError('');
      }}>Reprendre les précisions</Button>}
    </> : <>
      <p className="text-sm" id="revision-plan-guidance">{guidance}</p>
      <label className="block font-medium" htmlFor="revision-plan-answer">Votre réponse</label>
      <Textarea id="revision-plan-answer" ref={field} aria-describedby="revision-plan-guidance" rows={4} maxLength={revisionPlanAnswerLimit}
        disabled={locked} value={answer} onChange={event => setAnswer(event.target.value)} />
      <InterviewDictation active={recording} setActive={setRecording} disabled={busy}
        onKeyboard={() => field.current?.focus()} append={text => setAnswer(value =>
          [value.trimEnd(), text].filter(Boolean).join(' ').slice(0, revisionPlanAnswerLimit))} />
      {analysisAvailable && <InterviewPayloadPreview sections={[
        ...planLabels.map(key => ({ label: reviewFieldLabels[key], text: maskedFields[key] })),
        { label: 'Vos réponses', text: maskedDialogue.map(turn => turn.question + '\n' + turn.answer).join('\n\n') },
      ]} />}
      {turns.length >= revisionPlanTurnsLimit && <Button type="button" variant="outline" disabled={locked} onClick={() => {
        setAnswer(dialogue.map(turn => turn.answer).join('\n').slice(-revisionPlanAnswerLimit));
        setTurns([]);
        setQuestion(initialQuestion);
        setGuidance(initialGuidance);
      }}>Réunir les dernières réponses</Button>}
      <div className="flex flex-wrap gap-2">
        {analysisAvailable && <Button type="button" disabled={locked || !analysis.success || !answer.trim()} onClick={analyse}>
          {busy ? 'Analyse en cours…' : 'Analyser les précisions'}
        </Button>}
        <Button type="button" variant={analysisAvailable ? 'outline' : 'default'} disabled={locked} onClick={() => void editManually()}>
          Saisir directement les rubriques
        </Button>
      </div>
    </>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" disabled={locked || !hasWork} onClick={() => pause()}>Enregistrer le brouillon et quitter</Button>
      {onReview && <Button type="button" variant="outline" disabled={locked || !hasWork} onClick={() => pause(onReview)}>Relire avant export</Button>}
      <Button type="button" variant="ghost" disabled={locked} onClick={() => onBack(hasWork ? snapshot : undefined)}>Poursuivre rubrique par rubrique</Button>
    </div>
  </section>;
}
