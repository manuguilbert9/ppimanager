'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { interviewDomains } from '@/lib/ppi-interview';
import { auth } from '@/lib/firebase';
import { interviewTextMask } from '@/lib/interview-privacy';
import { followUpExcerpt, followUpSourceLimits } from '@/lib/priority-follow-up';
import { nextRevisionObjectiveLimit, nextRevisionRationaleLimit, nextRevisionDetailLimit, nextRevisionObservationLimit,
  nextRevisionAnalysisSchema, type NextRevisionAdvice } from '@/lib/interview-next-revision';
import { normalizeObservationQuote } from '@/lib/interview-observation-reuse';
import { prepareNextRevision } from '@/ai/interview/prepare-next-revision';
import type { CreatedUlisRevision, PrepareUlisRevision } from '@/lib/ulis-revision';
import type { Student } from '@/types';
import { InterviewDictation } from './interview-dictation';
import { InterviewPayloadPreview } from './interview-payload-preview';

export function InterviewNextRevision({ source, student, latest, disabled, onCreate, onStart }: {
  source: { key: string; review: string; need: string; objective: string; assessment: string; domain?: string };
  student: Student;
  latest: number;
  disabled?: boolean;
  onCreate: (input: PrepareUlisRevision) => Promise<CreatedUlisRevision | null>;
  onStart: (revision: CreatedUlisRevision) => void;
}) {
  const [date, setDate] = useState('');
  const [domain, setDomain] = useState(source.domain ?? '');
  const [observation, setObservation] = useState('');
  const [copyNeed, setCopyNeed] = useState(false);
  const [copyObjective, setCopyObjective] = useState(false);
  const [nextObjective, setNextObjective] = useState('');
  const [rationale, setRationale] = useState('');
  const [detail, setDetail] = useState('');
  const [advice, setAdvice] = useState<{ snapshot: string; detail: string; reply: NextRevisionAdvice }>();
  const [basedOn, setBasedOn] = useState<{ review: string; objective: string; assessment: string; domain: string; observation: string }>();
  const [analysing, setAnalysing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [dictationTarget, setDictationTarget] = useState<'detail' | 'observation'>('detail');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const detailField = useRef<HTMLTextAreaElement>(null);
  const observationField = useRef<HTMLTextAreaElement>(null);
  const mask = interviewTextMask(student);
  const analysis = nextRevisionAnalysisSchema.safeParse({
    domain, detail: mask(detail),
    review: followUpExcerpt(mask(source.review), followUpSourceLimits.review),
    objective: followUpExcerpt(mask(source.objective), followUpSourceLimits.objective),
    assessment: followUpExcerpt(mask(source.assessment), followUpSourceLimits.assessment),
    ...(observation.trim() ? { openingObservation: mask(observation.trim()) } : {}),
  });
  const sourceSnapshot = JSON.stringify([source.review, source.objective, source.assessment, domain, observation]);
  const reply = advice?.snapshot === sourceSnapshot ? advice.reply : undefined;
  const sourceChanged = !!basedOn && (basedOn.review !== source.review || basedOn.objective !== source.objective ||
    basedOn.assessment !== source.assessment || basedOn.domain !== domain || basedOn.observation !== observation);
  const canAnalyse = process.env.NEXT_PUBLIC_PPI_EMULATORS !== '1' && analysis.success && (!source.domain || source.domain === domain);
  useEffect(() => { if (reply?.question) detailField.current?.focus(); }, [reply?.question]);

  async function analyse() {
    if (disabled || !analysis.success || analysing || recording) return;
    setAnalysing(true);
    setError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) { setError('Reconnectez-vous pour utiliser l’assistant.'); return; }
      const result = await prepareNextRevision(analysis.data, token);
      if ('error' in result) setError(result.error);
      else setAdvice({ snapshot: sourceSnapshot, detail: analysis.data.detail, reply: result.advice });
    } catch { setError('L’analyse n’a pas abouti. Vous pouvez ajuster votre saisie ou réessayer.'); }
    finally { setAnalysing(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (disabled || submitting.current || sourceChanged || analysing || recording) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const revision = await onCreate({
        fromLineKey: source.key, expectedReview: source.review, expectedLatest: latest, date, domain, observation,
        ...(copyNeed ? { need: source.need } : {}),
        ...(copyObjective ? { objective: source.objective } : {}),
        ...(nextObjective.trim() ? { nextObjective } : {}),
        ...(rationale.trim() ? { rationale } : {}),
        ...(basedOn ? { expectedObjective: basedOn.objective, expectedAssessment: basedOn.assessment } : {}),
      });
      if (revision) onStart(revision);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'La révision n’a pas pu être créée. Réessayez.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <details className="rounded border bg-card p-3">
    <summary className="cursor-pointer font-medium">Préparer la prochaine révision</summary>
    <form className="mt-3 space-y-3" onSubmit={submit}>
      <p className="text-sm">Datez la nouvelle révision et choisissez les éléments à reprendre. Enregistrez ensuite les actions et leur évaluation dans le nouvel entretien.</p>
      <fieldset disabled={disabled || busy || analysing} className="min-w-0 space-y-3">
        <div>
          <label htmlFor="next-revision-date" className="block font-medium">Date de la nouvelle révision</label>
          <Input id="next-revision-date" className="mt-1 min-w-0" type="date" required min="1900-01-01" max="2200-12-31"
            value={date} onChange={event => setDate(event.target.value)} />
        </div>
        <div>
          <label htmlFor="next-revision-domain" className="block font-medium">Domaine de la nouvelle priorité</label>
          <select id="next-revision-domain" className="mt-1 block w-full rounded-md border bg-background p-2" required
            value={domain} onChange={event => setDomain(event.target.value)}>
            <option value="">Choisir un domaine</option>
            {interviewDomains.map(option => <option key={option.title}>{option.title}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="next-revision-observation" className="block font-medium">Observation au début de la révision (facultative)</label>
          <p id="next-revision-observation-help" className="mt-1 text-sm text-muted-foreground">Indiquez la situation, ce que l’élève a fait et l’aide disponible. Cette observation servira de point de départ pour le prochain bilan.</p>
          <Textarea id="next-revision-observation" ref={observationField} aria-describedby="next-revision-observation-help" className="mt-1" rows={3}
            maxLength={nextRevisionObservationLimit} value={observation} onChange={event => setObservation(event.target.value)} />
        </div>
        {source.need.trim() && <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={copyNeed} onChange={event => setCopyNeed(event.target.checked)} />
          <span className="[overflow-wrap:anywhere]">Reprendre le besoin prioritaire <small className="block whitespace-pre-wrap text-muted-foreground">{source.need}</small></span>
        </label>}
        {source.objective.trim() && <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={copyObjective} disabled={!!nextObjective.trim()}
            onChange={event => setCopyObjective(event.target.checked)} />
          <span className="[overflow-wrap:anywhere]">Reprendre la compétence visée <small className="block whitespace-pre-wrap text-muted-foreground">{source.objective}</small></span>
        </label>}
        <details className="space-y-3 rounded border p-3">
          <summary className="cursor-pointer font-medium">Définir la prochaine compétence à partir du bilan</summary>
          {canAnalyse && <div className="space-y-2">
            <label htmlFor="next-revision-detail" className="block text-sm font-medium">
              {reply?.question || 'Que souhaitez-vous poursuivre ou ajuster ?'}
            </label>
            {reply?.question && <p className="text-sm text-muted-foreground">Si vous avez un nouveau constat, indiquez-le dans l’observation au début de la révision.</p>}
            <Textarea id="next-revision-detail" ref={detailField} rows={2} maxLength={nextRevisionDetailLimit}
              value={detail} onChange={event => setDetail(event.target.value)} />
            <label htmlFor="next-revision-dictation" className="block text-sm font-medium">Champ à dicter</label>
            <select id="next-revision-dictation" className="w-full rounded border bg-background p-2 text-sm" disabled={recording}
              value={dictationTarget} onChange={event => setDictationTarget(event.target.value === 'observation' ? 'observation' : 'detail')}>
              <option value="detail">Votre précision</option>
              <option value="observation">Observation au début de la révision</option>
            </select>
            <InterviewDictation active={recording} setActive={setRecording} disabled={busy || analysing}
              onKeyboard={() => (dictationTarget === 'observation' ? observationField : detailField).current?.focus()}
              append={text => {
                const append = (value: string, limit: number) => [value.trimEnd(), text].filter(Boolean).join(' ').slice(0, limit);
                if (dictationTarget === 'observation') setObservation(value => append(value, nextRevisionObservationLimit));
                else setDetail(value => append(value, nextRevisionDetailLimit));
              }} />
            <InterviewPayloadPreview sections={[
              { label: 'Bilan validé', text: analysis.data.review },
              { label: 'Compétence précédente', text: analysis.data.objective },
              { label: 'Critère d’évaluation précédent', text: analysis.data.assessment },
              { label: 'Observation au début de la révision', text: analysis.data.openingObservation },
              { label: 'Votre précision', text: analysis.data.detail },
            ]} />
            <Button type="button" variant="outline" disabled={recording} onClick={analyse}>
              {analysing ? 'Analyse du bilan…' : 'Proposer la prochaine compétence'}
            </Button>
            {reply?.objective && advice?.detail === analysis.data.detail && <div className="space-y-2 rounded border bg-muted/40 p-3 text-sm" aria-live="polite">
              <p className="font-medium">{reply.objective}</p>
              <p>{reply.rationale}</p>
              <details>
                <summary className="cursor-pointer">Extraits utilisés</summary>
                {reply.evidence.map((quote, index) => <blockquote key={index} className="mt-2 border-l pl-3">
                  <p className="font-medium">{normalizeObservationQuote(analysis.data.review).includes(normalizeObservationQuote(quote))
                    ? 'Bilan validé' : 'Observation au début de la révision'}</p>
                  {quote}
                </blockquote>)}
              </details>
              <Button type="button" variant="outline" size="sm" onClick={() => {
                setNextObjective(reply.objective);
                setRationale(reply.rationale);
                setCopyObjective(false);
                setBasedOn({ review: source.review, objective: source.objective, assessment: source.assessment, domain, observation });
              }}>Reprendre cette proposition</Button>
            </div>}
          </div>}
          <label className="block text-sm font-medium">Nouvelle compétence à travailler (facultatif)
            <Textarea rows={2} maxLength={nextRevisionObjectiveLimit} value={nextObjective} disabled={copyObjective}
              onChange={event => setNextObjective(event.target.value)} />
          </label>
          <label className="block text-sm font-medium">Motif de la révision (facultatif)
            <Textarea rows={2} maxLength={nextRevisionRationaleLimit} value={rationale}
              onChange={event => setRationale(event.target.value)} />
          </label>
          {sourceChanged && <div className="space-y-2 text-sm">
            <p role="status">Un repère de la proposition a changé. Relisez-la avant de poursuivre.</p>
            <Button type="button" size="sm" variant="outline" onClick={() => {
              setBasedOn(undefined); setNextObjective(''); setRationale('');
            }}>Retirer la proposition</Button>
          </div>}
        </details>
        <Button type="submit" disabled={sourceChanged || recording}>{busy ? 'Création en cours…' : 'Créer la révision'}</Button>
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  </details>;
}
