'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { prepareFollowUp } from '@/ai/interview/prepare-follow-up';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { auth } from '@/lib/firebase';
import { diagnosticPreparationFieldLimit, diagnosticPreparationFields, diagnosticPreparationSchema, type DiagnosticPreparation } from '@/lib/diagnostic-observation-preparation';
import { interviewTextMask } from '@/lib/interview-privacy';
import { followUpExcerpt, followUpSource, followUpSourceLimits, savedPriorityFollowUp, sameFollowUpSource, samePriorityFollowUp,
  type PriorityFollowUp, type SavePriorityFollowUp } from '@/lib/priority-follow-up';
import type { Student } from '@/types';
import { InterviewDictation } from './interview-dictation';
import { InterviewPayloadPreview } from './interview-payload-preview';

const emptyPreparation = { task: '', comparison: '', record: '' };
const fields = Object.keys(diagnosticPreparationFields) as (keyof DiagnosticPreparation)[];
const sourceLabels = { review: 'Bilan validé', objective: 'Compétence visée', assessment: 'Évaluation prévue' } as const;
const sourceFields = Object.keys(sourceLabels) as (keyof typeof sourceLabels)[];

export function PriorityFollowUpEditor({ student, line, disabled, onSave, onRecord, focusPreparation }: {
  student: Student;
  line: string;
  disabled?: boolean;
  onSave: SavePriorityFollowUp;
  onRecord: (line: string, preparation: PriorityFollowUp) => void;
  focusPreparation?: boolean;
}) {
  const id = useId();
  const heading = useRef<HTMLElement>(null);
  const source = followUpSource(student, line);
  const saved = savedPriorityFollowUp(student, line);
  const [values, setValues] = useState<DiagnosticPreparation>(saved ?? emptyPreparation);
  const [baseline, setBaseline] = useState(saved);
  const [detail, setDetail] = useState('');
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { if (focusPreparation) heading.current?.focus(); }, [focusPreparation]);
  if (!source) return null;

  const parsed = diagnosticPreparationSchema.safeParse(Object.fromEntries(fields.map(field => [field, values[field]])));
  const change = !samePriorityFollowUp(saved, baseline);
  const outdated = !!saved && !sameFollowUpSource(source, saved.source);
  const locked = busy || disabled || change || recording;
  const mask = interviewTextMask(student);
  const submitted = { ...source };
  for (const field of sourceFields) {
    submitted[field] = followUpExcerpt(mask(source[field]), followUpSourceLimits[field]);
  }
  const maskedDetail = mask(detail).trim();

  async function analyse() {
    setBusy(true); setError(''); setMessage('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Session expirée.');
      const result = await prepareFollowUp({ ...submitted, ...(maskedDetail ? { detail: maskedDetail } : {}) }, token);
      if ('error' in result) { setError(result.error); return; }
      if ('question' in result.suggestion) { setQuestion(result.suggestion.question); return; }
      setValues(result.suggestion);
      setQuestion('');
      setMessage('Proposition à relire avant l’enregistrement.');
    } catch { setError('La proposition n’a pas pu être préparée. Votre saisie reste disponible.'); }
    finally { setBusy(false); }
  }

  async function save(preparation: PriorityFollowUp | null) {
    setBusy(true); setError(''); setMessage('');
    try {
      await onSave(line, preparation, baseline);
      setBaseline(preparation ?? undefined);
      setValues(preparation ?? emptyPreparation);
      setMessage(preparation ? 'Observation à venir enregistrée.' : 'Préparation retirée.');
    } catch (issue) {
      setError(issue instanceof Error && issue.name === 'PriorityFollowUpChanged' ? issue.message
        : 'La préparation n’a pas pu être enregistrée. Votre saisie reste disponible.');
    } finally { setBusy(false); }
  }

  const updated = parsed.success ? { ...parsed.data, source } : null;
  return <details className="space-y-3 rounded border bg-card p-3" open={!!saved}>
    <summary ref={heading} className="cursor-pointer font-medium">Préparer l’observation suivante</summary>
    <details className="rounded border bg-muted/40 p-2 text-sm">
      <summary className="cursor-pointer">Relire le bilan validé</summary>
      <p className="mt-2 whitespace-pre-wrap">{source.review}</p>
    </details>
    {outdated && <p role="status" className="text-sm">Les repères du PPI ont changé. Relisez la préparation et enregistrez-la à nouveau pour l’inclure dans Word.</p>}
    {fields.map(field => <div key={field}>
      <label htmlFor={id + field} className="block text-sm font-medium">{diagnosticPreparationFields[field]}</label>
      <Textarea id={id + field} value={values[field]} rows={2} maxLength={diagnosticPreparationFieldLimit} disabled={locked}
        onChange={event => {
          setValues(previous => ({ ...previous, [field]: event.target.value }));
          setMessage('');
        }} />
    </div>)}
    {process.env.NEXT_PUBLIC_PPI_EMULATORS !== '1' && <div className="space-y-2">
      {(question || detail) && <div>
        {question && <p role="status" className="text-sm">{question}</p>}
        <label htmlFor={id + 'detail'} className="block text-sm font-medium">Votre précision</label>
        <Textarea id={id + 'detail'} value={detail} rows={2} maxLength={1200} disabled={locked}
          onChange={event => setDetail(event.target.value)} />
        <InterviewDictation active={recording} setActive={setRecording} disabled={busy || !!disabled || change}
          onKeyboard={() => document.getElementById(id + 'detail')?.focus()}
          append={text => setDetail(previous => [previous.trimEnd(), text].filter(Boolean).join(' '))} />
        {detail.trim().length > 1200 && <p role="status" className="text-sm">Raccourcissez la précision avant de l’analyser.</p>}
      </div>}
      <Button type="button" size="sm" variant="outline" disabled={locked || (!!question && !detail.trim()) || detail.trim().length > 1200}
        onClick={() => void analyse()}>{busy ? 'Proposition en cours…' : question ? 'Analyser cette précision' : 'Proposer à partir du bilan'}</Button>
      <InterviewPayloadPreview sections={[
        ...sourceFields.map(field => ({ label: sourceLabels[field], text: submitted[field] })),
        { label: 'Votre précision', text: maskedDetail },
      ]} />
    </div>}
    {message && <p role="status" className="text-sm">{message}</p>}
    {(error || change) && <p role="alert" className="text-sm text-destructive">{error || 'La préparation a changé. Rechargez-la pour poursuivre.'}</p>}
    <div className="flex flex-wrap gap-2">
      {change ? <Button type="button" size="sm" variant="outline" disabled={busy || disabled} onClick={() => {
        setValues(saved ?? emptyPreparation); setBaseline(saved); setError('');
      }}>Relire la préparation enregistrée</Button> : <>
        <Button type="button" size="sm" disabled={locked || !updated || samePriorityFollowUp(updated, baseline)}
          onClick={() => { if (updated) void save(updated); }}>Enregistrer l’observation à venir</Button>
        {saved && !outdated && <Button type="button" size="sm" variant="outline"
          disabled={locked || !updated || !samePriorityFollowUp(updated, saved)}
          onClick={() => onRecord(line, saved)}>Relever la nouvelle observation</Button>}
        {saved && <Button type="button" size="sm" variant="ghost" disabled={locked}
          onClick={() => void save(null)}>Retirer la préparation</Button>}
      </>}
    </div>
  </details>;
}
