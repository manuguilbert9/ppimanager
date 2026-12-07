'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { analyseDiagnosticNarrative, analyseNarrative } from '@/ai/interview/analyse-narrative';
import { auth } from '@/lib/firebase';
import type { NarrativeDraft } from '@/lib/interview-draft';
import { diagnosticNarrativePositions, MAX_NARRATIVE_LENGTH, type NarrativeLabel } from '@/lib/interview-narrative';
import { diagnosticCriteria, type DiagnosticDomain, type PriorityCriterion } from '@/lib/ppi-diagnostic-criteria';
import { interviewTextMask } from '@/lib/interview-privacy';
import { priorityActivityLabel } from '@/lib/interview-priority-comparison';
import type { Student } from '@/types';
import { InterviewDictation } from './interview-dictation';
import { InterviewPayloadPreview } from './interview-payload-preview';

interface Props {
  student: Student;
  topic: string;
  labels: NarrativeLabel[];
  diagnostic?: { domain: DiagnosticDomain; criteria: PriorityCriterion[] };
  priorityActivity?: string;
  onContinue: (narrative: string) => void;
  draft?: NarrativeDraft;
  initialNarrative: string;
  onPause: (draft: NarrativeDraft) => Promise<void>;
  onSave: (accepted: NonNullable<NarrativeDraft['proposals']>) => Promise<void>;
}

export function InterviewNarrative({ student, topic, labels, diagnostic, priorityActivity, onContinue, onSave, draft, initialNarrative, onPause }: Props) {
  const [narrative, setNarrative] = useState(draft?.text ?? initialNarrative);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [proposals, setProposals] = useState<NarrativeDraft['proposals']>(() => draft?.proposals?.filter(proposal =>
    'criterion' in proposal ? diagnostic?.criteria.includes(proposal.criterion) : labels.includes(proposal.label)) ?? null);
  const heading = useRef<HTMLHeadingElement>(null);
  const locked = busy || recording;
  const tooLong = narrative.trim().length > MAX_NARRATIVE_LENGTH;
  const hasSelection = proposals?.some(p => p.selected && p.text.trim()) ?? false;
  const reviewingProposals = proposals !== null;
  const mask = useMemo(() => interviewTextMask(student), [student]);
  const maskedNarrative = mask(narrative.trim());
  const maskedActivity = priorityActivity && mask(priorityActivity).trim();
  useEffect(() => heading.current?.focus(), [reviewingProposals]);

  async function analyse() {
    setBusy(true);
    setError('');
    try {
      const session = await auth.currentUser?.getIdToken();
      if (!session) throw new Error('Session expirée.');
      const result = diagnostic
        ? await analyseDiagnosticNarrative({ criteria: diagnostic.criteria, narrative: maskedNarrative }, session)
        : await analyseNarrative({ topic, labels, narrative: maskedNarrative,
          ...(maskedActivity ? { priorityActivity: maskedActivity } : {}),
        }, session);
      if ('error' in result) {
        setError(result.error);
        return;
      }
      setProposals(result.proposals.map(proposal => ({ ...proposal, selected: false })));
    } catch {
      setError('L’analyse a échoué. Votre récit est toujours disponible.');
    } finally { setBusy(false); }
  }

  async function save() {
    if (!proposals) return;
    const values = proposals.filter(proposal => proposal.selected && proposal.text.trim())
      .map(proposal => ({ ...proposal, text: proposal.text.trim() }));
    if (!values.length) return;
    setBusy(true);
    setError('');
    try {
      await onSave(values);
      onContinue(narrative);
    } catch (error) {
      setError(error instanceof Error && ['UlisCellAlreadyFilled', 'UlisPriorityChanged'].includes(error.name)
        ? error.message
        : 'L’enregistrement a échoué. Les propositions restent disponibles.');
    } finally { setBusy(false); }
  }

  async function pause() {
    setBusy(true);
    setError('');
    try {
      await onPause({ text: narrative, proposals });
    } catch (issue) {
      setError(issue instanceof Error && issue.name === 'InterviewDraftConflict' ? issue.message
        : 'Le brouillon n’a pas pu être enregistré. Votre récit reste disponible ici.');
    } finally { setBusy(false); }
  }

  return <section className="space-y-4 rounded-lg border bg-card p-5" aria-labelledby="narrative-title">
    <h2 id="narrative-title" ref={heading} tabIndex={-1} className="text-xl font-semibold">{proposals ? 'Relire les propositions' : 'Raconter une situation de classe'}</h2>
    {proposals === null ? <>
      {diagnostic?.domain === 'Lecture' ? <p>Pour les mots, précisez ce qui était écrit, ce que l’élève a dit et comment il a vérifié ou corrigé sa lecture. Pour la compréhension, décrivez ce qu’il dit ou montre sur le même point du sens après sa lecture puis après la lecture d’un adulte. Indiquez les textes, la consigne et les aides de chaque essai.</p>
        : diagnostic ? <p>Décrivez un ou plusieurs essais de dénombrement. Précisez la collection, la consigne, les mots-nombres prononcés, ce que l’élève pointe ou déplace, le total annoncé et les aides utilisées. Si vous avez changé le matériel ou le parcours des objets, indiquez ce que l’élève a fait à chaque essai.</p>
        : <p>Décrivez une réussite, un obstacle et les aides utilisées dans ce domaine. Si vous les connaissez, ajoutez ce que l’élève a dit ou montré et le rôle des adultes qui rapportent une autre observation. Indiquez la suite choisie par l’équipe si elle en a convenu.</p>}
      {priorityActivity && <details className="rounded border bg-muted/40 p-3 text-sm" open>
        <summary className="cursor-pointer">{priorityActivityLabel}</summary>
        <p className="mt-2 whitespace-pre-wrap">{priorityActivity}</p>
      </details>}
      <label htmlFor="interview-narrative" className="block font-medium">Votre récit</label>
      <Textarea id="interview-narrative" rows={6} value={narrative} disabled={busy} onChange={event => setNarrative(event.target.value)} />
      <InterviewDictation active={recording} setActive={setRecording} disabled={busy}
        onKeyboard={() => document.getElementById('interview-narrative')?.focus()}
        append={text => setNarrative(current => [current.trimEnd(), text].filter(Boolean).join(' '))} />
      <p className="text-sm text-muted-foreground">Désignez les personnes par leur rôle. Le récit sert de contexte aux relances.</p>
      <InterviewPayloadPreview sections={[
        { label: 'Votre récit', text: maskedNarrative },
        { label: priorityActivityLabel, text: maskedActivity },
      ]} />
      {tooLong && <p role="status">Raccourcissez le récit à {MAX_NARRATIVE_LENGTH.toLocaleString('fr-FR')} caractères pour l’analyser.</p>}
    </> : proposals.length ? <>
      <p>Comparez chaque formulation à son extrait. Cochez les rubriques à enregistrer, puis poursuivez les autres étapes.</p>
      {proposals.map((proposal, index) => {
        const label = 'criterion' in proposal ? diagnosticCriteria[proposal.criterion].label : proposal.label;
        return <fieldset key={label} className="space-y-2 rounded-md border p-3" disabled={busy}>
          <legend className="px-1 font-medium">{label}</legend>
          {'criterion' in proposal && <label className="block text-sm">
            Positionnement · {label}
            <select className="mt-1 block w-full rounded-md border bg-background p-2" value={proposal.position} onChange={event => {
              const position = event.target.value;
              setProposals(current => current?.map((item, i) => i === index && 'criterion' in item ? { ...item, position } : item) ?? null);
            }}>
              {diagnosticNarrativePositions(proposal.criterion).map(position => <option key={position}>{position}</option>)}
            </select>
          </label>}
          <label htmlFor={`narrative-proposal-${index}`} className="sr-only">Formulation · {label}</label>
          <Textarea id={`narrative-proposal-${index}`} rows={3} value={proposal.text} onChange={event => {
            const text = event.target.value;
            setProposals(current => current?.map((item, i) => i === index ? { ...item, text } : item) ?? null);
          }} />
          <details className="text-sm">
            <summary className="cursor-pointer">Extraits du récit transmis</summary>
            {proposal.evidence.map((quote, index) => <blockquote key={index} className="mt-1 border-l pl-3">{quote}</blockquote>)}
          </details>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={proposal.selected} onChange={event => {
              const selected = event.target.checked;
              setProposals(current => current?.map((item, i) => i === index ? { ...item, selected } : item) ?? null);
            }} />
            Enregistrer cette proposition
          </label>
        </fieldset>;
      })}
    </> : <p>Aucune rubrique n’a pu être proposée. Vous pouvez préciser le récit ou répondre aux questions de l’entretien.</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-2">
      {proposals === null
        ? <Button type="button" disabled={locked || tooLong || !narrative.trim() || diagnostic?.criteria.length === 0}
          onClick={analyse}>{busy ? 'Analyse en cours…' : 'Analyser le récit'}</Button>
        : <>
          <Button type="button" disabled={busy || !hasSelection} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer et poursuivre'}</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => {setError(''); setProposals(null);}}>Reprendre le récit</Button>
        </>}
      <Button type="button" variant="outline" disabled={locked} onClick={pause}>Enregistrer le brouillon et quitter</Button>
      <Button type="button" variant="ghost" disabled={locked} onClick={() => onContinue(narrative)}>Poursuivre par questions</Button>
    </div>
  </section>;
}
