'use client';

import { useId, useRef, useState } from 'react';
import { comparePriorities } from '@/ai/interview/compare-priorities';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { auth } from '@/lib/firebase';
import { interviewTextMask } from '@/lib/interview-privacy';
import { priorityComparisonSchema, priorityContextLimit, type PriorityComparisonReply, type PriorityDomainEvidence } from '@/lib/interview-priority-comparison';
import { referencesFor } from '@/lib/interview-references';
import type { Student } from '@/types';
import { InterviewDictation } from './interview-dictation';
import { InterviewPayloadPreview } from './interview-payload-preview';

const source = referencesFor('', 'Comparer deux pistes')[0];

export function InterviewPriorityComparison({ student, candidates, preferred, initialActivity, onChoose }: {
  student: Student;
  candidates: PriorityDomainEvidence[];
  preferred: string;
  initialActivity?: string;
  onChoose: (domain: string, activity?: string) => void;
}) {
  const [first, setFirst] = useState(preferred);
  const [second, setSecond] = useState('');
  const [context, setContext] = useState(initialActivity ?? '');
  const [carryContext, setCarryContext] = useState(true);
  const [dictating, setDictating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ snapshot: string; domains: string; reply: PriorityComparisonReply }>();
  const heading = useId();
  const contextField = useRef<HTMLTextAreaElement>(null);
  const selectedFirst = candidates.find(item => item.domain === first) ?? candidates[0];
  const others = candidates.filter(item => item.domain !== selectedFirst.domain);
  const selectedSecond = others.find(item => item.domain === second) ?? others[0];
  const selected = [selectedFirst, selectedSecond];
  const mask = interviewTextMask(student);
  const comparison = priorityComparisonSchema.safeParse({
    domains: selected.map(domain => ({
      ...domain, observations: domain.observations.map(item => ({ ...item, text: mask(item.text) })),
    })),
    context: mask(context),
  });
  const snapshot = comparison.success ? JSON.stringify(comparison.data) : '';
  const domains = JSON.stringify(comparison.success ? comparison.data.domains : []);
  const reply = snapshot === result?.snapshot ? result.reply : undefined;
  const question = domains === result?.domains ? result.reply.question : '';
  const canAnalyse = process.env.NEXT_PUBLIC_PPI_EMULATORS !== '1' && comparison.success;

  async function analyse() {
    if (!comparison.success || busy || dictating) return;
    setBusy(true);
    setError('');
    setResult(undefined);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) { setError('Reconnectez-vous pour utiliser l’assistant.'); return; }
      const answer = await comparePriorities(comparison.data, token);
      if ('error' in answer) setError(answer.error);
      else setResult({ snapshot, domains, reply: answer.reply });
    } catch {
      setError('La comparaison n’a pas abouti. Vous pouvez réessayer.');
    } finally { setBusy(false); }
  }

  return <section aria-labelledby={heading} className="space-y-4 rounded-lg border p-4">
    <h3 id={heading} className="font-semibold">Comparer deux pistes de priorité</h3>
    <div className="grid gap-3 md:grid-cols-2">
      {selected.map((domain, index) => {
        const options = candidates.filter(item => index === 0 || item.domain !== selectedFirst.domain);
        const change = index === 0 ? setFirst : setSecond;
        return <div key={index} className="min-w-0 space-y-3 rounded border p-3">
          <label className="block text-sm">
            {index === 0 ? 'Premier domaine à comparer' : 'Second domaine à comparer'}
            <select className="mt-1 w-full rounded border bg-background p-2" value={domain.domain}
              disabled={busy || dictating} onChange={event => {
                if (index === 0 && event.target.value === selectedSecond.domain) setSecond(selectedFirst.domain);
                change(event.target.value);
                setError('');
              }}>
              {options.map(item => <option key={item.domain} value={item.domain}>{item.domain}</option>)}
            </select>
          </label>
          <dl className="space-y-2 break-words text-sm">
            {domain.observations.map(item => <div key={item.label}>
              <dt className="font-medium">{item.label}</dt>
              <dd className="whitespace-pre-wrap">{item.text.length > 360 ? <details>
                <summary className="cursor-pointer">{item.text.slice(0, 360).trimEnd()}…</summary>
                <p className="mt-1">{item.text}</p>
              </details> : item.text}</dd>
            </div>)}
          </dl>
        </div>;
      })}
    </div>
    <div className="space-y-2">
      <label className="block text-sm">
        <span>{question || 'Quelle activité compte le plus à court terme pour l’élève ou l’équipe ?'}</span>
        <Textarea ref={contextField} className="mt-1" value={context} maxLength={priorityContextLimit} disabled={busy}
          onChange={event => setContext(event.target.value)}
          placeholder="Indiquez une activité à venir ou un choix exprimé par l’élève, si vous le connaissez." />
      </label>
      <InterviewDictation append={text => setContext(value => (value.trim() ? value.trimEnd() + ' ' + text : text).slice(0, priorityContextLimit))}
        active={dictating} setActive={setDictating} disabled={busy} onKeyboard={() => contextField.current?.focus()} />
      {context.trim() && <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={carryContext} disabled={busy || dictating}
          onChange={event => setCarryContext(event.target.checked)} />
        Reprendre cette précision dans le parcours choisi
      </label>}
    </div>
    {canAnalyse && <div className="space-y-2">
      <InterviewPayloadPreview sections={[
        ...comparison.data.domains.map(item => ({ label: item.domain, text: item.observations.map(note => note.label + ' · ' + note.text).join('\n\n') })),
        { label: 'Précision de l’enseignant', text: comparison.data.context },
      ]} />
      <Button type="button" variant="outline" onClick={analyse} disabled={busy || dictating}>
        {busy ? 'Comparaison en cours…' : 'Demander une comparaison à l’IA'}
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {reply && <div aria-live="polite" className="space-y-2 rounded border bg-muted/40 p-3">
        <h4 className="font-medium">{reply.preferredDomain ? 'Piste proposée · ' + reply.preferredDomain : 'Un repère à préciser'}</h4>
        <p>{reply.reason}</p>
        <details className="text-sm">
          <summary className="cursor-pointer">Extraits comparés</summary>
          {reply.evidence.map((quote, index) => <blockquote key={index} className="mt-2 border-l pl-3">
            <p className="font-medium">{selected[index].domain}</p>{quote}
          </blockquote>)}
        </details>
      </div>}
    </div>}
    <div className="flex flex-wrap gap-2">
      {selected.map(domain => <Button key={domain.domain} type="button" variant="outline" size="sm" disabled={busy || dictating}
        className="h-auto min-h-9 whitespace-normal"
        onClick={() => onChoose(domain.domain, carryContext ? context.trim() || undefined : undefined)}>Choisir {domain.domain}</Button>)}
    </div>
    {source && <p className="text-xs text-muted-foreground">{source.source}, {source.locator}</p>}
  </section>;
}
