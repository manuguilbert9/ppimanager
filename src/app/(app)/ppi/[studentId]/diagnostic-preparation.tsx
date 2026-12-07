'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { diagnosticPreparationExamples, diagnosticPreparationFieldLimit, diagnosticPreparationFields, diagnosticPreparationSchema, sameDiagnosticPreparation, type DiagnosticPreparation } from '@/lib/diagnostic-observation-preparation';
import { diagnosticCriteria, diagnosticInterventionSource, type DiagnosticCriterionId } from '@/lib/ppi-diagnostic-criteria';

const fields = Object.keys(diagnosticPreparationFields) as (keyof DiagnosticPreparation)[];

export function DiagnosticPreparationEditor({ criterion, saved, followUp, disabled, onSave }: {
  criterion: DiagnosticCriterionId;
  saved?: DiagnosticPreparation;
  followUp: string;
  disabled: boolean;
  onSave: (plan: DiagnosticPreparation | null, expected?: DiagnosticPreparation) => Promise<void>;
}) {
  const example = diagnosticPreparationExamples[criterion];
  const [values, setValues] = useState(saved ?? example);
  const [baseline, setBaseline] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const prepared = diagnosticPreparationSchema.safeParse(values);
  const changed = !sameDiagnosticPreparation(saved, baseline);
  const edited = !sameDiagnosticPreparation(values, baseline ?? example);
  const source = diagnosticInterventionSource(criterion);

  async function save(plan: DiagnosticPreparation | null) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await onSave(plan, baseline);
      setBaseline(plan ?? undefined);
      setValues(plan ?? example);
      setMessage(plan ? 'Préparation enregistrée.' : 'Préparation retirée.');
    } catch (issue) {
      setError(issue instanceof Error && issue.name === 'DiagnosticPreparationChanged' ? issue.message
        : 'La préparation n’a pas pu être enregistrée. Votre saisie reste disponible.');
    } finally { setBusy(false); }
  }

  return <details className="space-y-3 rounded border bg-muted/40 p-3" open={!!saved}>
    <summary className="cursor-pointer font-medium">{saved ? 'Préparation enregistrée' : 'Préparer une observation'}</summary>
    <p className="text-sm">{saved ? 'Utilisez ces repères pendant la tâche. Au retour, décrivez ce que l’élève a réellement fait.'
      : 'Adaptez cette proposition à la classe. Vous pourrez retrouver la tâche, les conditions d’aide et la trace à relever.'}</p>
    {followUp && <p className="text-sm"><strong>Point à vérifier. </strong>{followUp}</p>}
    {fields.map(field => <div key={field}>
      <label htmlFor={'diagnostic-preparation-' + field} className="text-sm font-medium">{diagnosticPreparationFields[field]}</label>
      <Textarea id={'diagnostic-preparation-' + field} rows={2} maxLength={diagnosticPreparationFieldLimit}
        value={values[field]} disabled={disabled || busy} onChange={event => {
          setValues(previous => ({ ...previous, [field]: event.target.value }));
          setMessage('');
        }} />
    </div>)}
    <p className="text-sm text-muted-foreground">{source.url
      ? <a className="underline" href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
      : diagnosticCriteria[criterion].source.label}{source.cappei && ' · ' + source.cappei}</p>
    {(message || edited) && <p role="status" className="text-sm">{message || 'Modifications de la préparation à enregistrer.'}</p>}
    {(changed || error) && <p role="alert" className="text-sm text-destructive">{error || 'La préparation a changé. Rechargez-la pour poursuivre.'}</p>}
    <div className="flex flex-wrap gap-2">
      {changed ? <Button type="button" size="sm" variant="outline" disabled={busy || disabled} onClick={() => {
        setValues(saved ?? example);
        setBaseline(saved);
        setError('');
      }}>Relire la préparation enregistrée</Button> : <>
        <Button type="button" size="sm" variant="outline"
          disabled={busy || disabled || !prepared.success || sameDiagnosticPreparation(prepared.data, baseline)}
          onClick={() => { if (prepared.success) void save(prepared.data); }}>Enregistrer la préparation</Button>
        {saved && <Button type="button" size="sm" variant="ghost" disabled={busy || disabled}
          onClick={() => void save(null)}>Retirer la préparation</Button>}
      </>}
    </div>
  </details>;
}
