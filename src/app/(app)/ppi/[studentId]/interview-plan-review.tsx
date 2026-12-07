'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { analysePlan } from '@/ai/interview/analyse-plan';
import { auth } from '@/lib/firebase';
import { extractReviewFields, hasReviewPair, reviewChecks, reviewCheckKeys, reviewFields, reviewFieldLabels,
  type ReviewCheck, type ReviewField, type ReviewFields, type ReviewSignal } from '@/lib/interview-review';
import { Textarea } from '@/components/ui/textarea';
import type { InterviewStep } from '@/lib/ppi-interview';
import { interviewTextMask } from '@/lib/interview-privacy';
import { InterviewPayloadPreview } from './interview-payload-preview';
import { readUlisCell } from '@/lib/ulis-template';
import type { PlanRevision } from '@/lib/interview-plan-revision';
import type { Student } from '@/types';

function fieldValues(student: Student, steps: InterviewStep[]) {
  return Object.fromEntries(reviewFields.map(field => {
    const step = steps.find(item => item.label === reviewFieldLabels[field]);
    return [field, step ? readUlisCell(student, step.cell).trim() : ''];
  })) as ReviewFields;
}

const fieldsToShow: Record<ReviewCheck, readonly ReviewField[]> = {
  need: ['obstacle', 'need'],
  objective: ['strength', 'objective'],
  transfer: ['objective', 'device', 'transfer'],
  assessment: ['objective', 'assessment'],
};

export function InterviewPlanReview({ steps, student, onSave, onRefine }: {
  steps: InterviewStep[];
  student: Student;
  onSave: (changes: Record<string, string>, expected: Record<string, string>) => Promise<void>;
  onRefine?: (key: string, revision: PlanRevision) => void;
}) {
  const [editing, setEditing] = useState<{ key: string; check: ReviewCheck; text: string; original: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [review, setReview] = useState<{ signature: string; signals: ReviewSignal[] } | null>(null);
  const [reviewError, setReviewError] = useState('');
  const [analysing, setAnalysing] = useState(false);
  const headingId = useId();
  const correctionField = useRef<HTMLTextAreaElement>(null);
  const fields = fieldValues(student, steps);
  const mask = interviewTextMask(student);
  const submitted = extractReviewFields(Object.fromEntries(reviewFields.map(field => [field, mask(fields[field])])) as ReviewFields);
  const signature = JSON.stringify(fields);
  const sameReview = review?.signature === signature ? review : null;
  const canAnalyse = reviewCheckKeys.some(key => hasReviewPair(key, field => !!fields[field]));
  useEffect(() => {
    correctionField.current?.focus();
  }, [editing?.key, editing?.check]);

  function startCorrection(step: InterviewStep, check: ReviewCheck) {
    const original = readUlisCell(student, step.cell);
    setEditing({ key: step.cell.key, check, text: original, original });
    setStatus('');
  }

  function startRefinement(step: InterviewStep, { check, question, evidence }: ReviewSignal) {
    const sources = evidence.flatMap(({ field }) => steps.find(source => source.label === reviewFieldLabels[field]) ?? []);
    const expected = [...new Set([step, ...sources])].map(source => ({
      key: source.cell.key, value: readUlisCell(student, source.cell),
    }));
    onRefine?.(step.cell.key, { check, question, evidence, expected });
  }

  async function analyse() {
    setAnalysing(true);
    setReviewError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Session expirée.');
      const result = await analysePlan(submitted, token);
      if ('error' in result) {
        setReviewError(result.error);
        return;
      }
      setReview({ signature, signals: result.signals });
    } catch { setReviewError('La relecture a échoué. Réessayez si nécessaire.'); }
    finally { setAnalysing(false); }
  }
  async function save() {
    if (!editing?.text.trim()) return;
    setBusy(true);
    setStatus('');
    try {
      await onSave({ [editing.key]: editing.text.trim() }, { [editing.key]: editing.original });
      setEditing(null);
      setStatus('Rubrique corrigée.');
    } catch (issue) {
      setStatus(issue instanceof Error && ['UlisPriorityChanged', 'UlisCellChanged'].includes(issue.name) ? issue.message
        : 'La correction n’a pas pu être enregistrée.');
    }
    finally { setBusy(false); }
  }
  return <section aria-labelledby={headingId} className="space-y-4 rounded-lg border bg-card p-5">
    <h3 id={headingId} className="text-xl font-semibold">Relire la cohérence du plan</h3>
    {reviewCheckKeys.map(key => {
      const check = reviewChecks[key];
      const labels = fieldsToShow[key].map(field => reviewFieldLabels[field]);
      return <section key={key} className="space-y-2 border-t pt-3">
      <h4 className="font-medium">{check.title}</h4>
      <p className="text-sm">{check.question}</p>
      <dl className="space-y-2">{labels.map(label => {
        const step = steps.find(s => s.label === label);
        if (!step) return null;
        const value = readUlisCell(student, step.cell);
        return <div key={step.cell.key}>
          <dt className="text-sm font-medium">{label}</dt>
          {editing?.key === step.cell.key && editing.check === key ? <dd className="space-y-2">
            <Textarea ref={correctionField} aria-label={`Correction · ${label}`} value={editing.text} disabled={busy}
              onChange={event => setEditing({ ...editing, text: event.target.value })} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" disabled={busy || !editing.text.trim()} onClick={save}>Enregistrer la correction</Button>
              <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setEditing(null)}>Annuler</Button>
            </div>
          </dd> : <dd className="flex items-start gap-2 text-sm">
            <span className="flex-1 whitespace-pre-wrap">{value.trim() || 'À renseigner'}</span>
            {value.trim() && !step.direct && <Button type="button" size="sm" variant="ghost" disabled={busy || analysing || !!editing}
              onClick={() => startCorrection(step, key)}>
              Modifier <span className="sr-only">{label}</span>
            </Button>}
          </dd>}
        </div>;
      })}</dl>
      <p className="text-xs text-muted-foreground">{check.source}</p>
    </section>;
    })}
    {process.env.NEXT_PUBLIC_PPI_EMULATORS !== '1' && canAnalyse && <div className="space-y-3 border-t pt-3">
      <Button type="button" variant="outline" disabled={busy || !!editing || analysing} onClick={analyse}>
        {analysing ? 'Relecture en cours…' : 'Demander une relecture à l’IA'}
      </Button>
      <InterviewPayloadPreview sections={reviewFields.map(field => ({
        label: reviewFieldLabels[field] + (submitted.excerpted?.includes(field) ? ' · Extraits' : ''), text: submitted[field],
      }))} />
      {reviewError && <p role="alert" className="text-sm text-destructive">{reviewError}</p>}
      {sameReview && <div aria-live="polite">
        {sameReview.signals.length ? <ul className="space-y-3">{sameReview.signals.map(signal => {
          const label = reviewFieldLabels[reviewChecks[signal.check].focus];
          const step = steps.find(item => item.label === label);
          return <li key={signal.check} className="rounded border bg-muted/40 p-3">
            <h4 className="font-medium">{reviewChecks[signal.check].title}</h4>
            <p className="mt-1 text-sm">{signal.observation}</p>
            <p className="mt-1">{signal.question}</p>
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer">Extraits comparés</summary>
              {signal.evidence.map(({ field, quote }, index) => (
                <blockquote key={index} className="mt-1 border-l pl-3">
                  <p className="font-medium">{reviewFieldLabels[field]}</p>{quote}
                </blockquote>
              ))}
            </details>
            {step && <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" disabled={busy || analysing || !!editing}
                onClick={() => startCorrection(step, signal.check)}>Corriger · {label}</Button>
              {onRefine && <Button type="button" size="sm" className="h-auto min-h-9 whitespace-normal"
                disabled={busy || analysing || !!editing} onClick={() => startRefinement(step, signal)}>
                Retravailler dans l’entretien · {label}
              </Button>}
            </div>}
          </li>;
        })}</ul> : <p>Aucun point à discuter relevé dans les rubriques analysées.</p>}
      </div>}
    </div>}
    <p role="status">{status}</p>
  </section>;
}
