import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { diagnosticTrialFields, type DiagnosticTrial, type DiagnosticTrialDrafts } from '@/lib/diagnostic-trials';

const fields = Object.keys(diagnosticTrialFields) as (keyof DiagnosticTrial)[];

export function DiagnosticTrialsEditor({ trials, disabled, readingModes, onEdit }: {
  trials: DiagnosticTrialDrafts;
  disabled: boolean;
  readingModes?: readonly [string, string];
  onEdit: (index: number, field: keyof DiagnosticTrial, value: string) => void;
}) {
  return <section id="diagnostic-trials-editor" aria-label="Comparer deux essais" className="space-y-3 rounded border bg-muted/40 p-3">
    <p className="text-sm">{readingModes
      ? 'Décrivez deux textes comparables et la question posée ou le geste demandé. Relevez les réponses et les aides réellement données. Si l’élève a déjà entendu le texte, précisez-le.'
      : 'Décrivez la situation et ce que l’élève a fait dans deux essais déjà réalisés. Une comparaison est plus facile à interpréter quand une seule condition change.'}</p>
    <div className="grid gap-3 md:grid-cols-2">
      {trials.map((trial, index) => <fieldset key={index} className="min-w-0 space-y-3 rounded border bg-card p-3">
        <legend className="px-1 font-medium">{readingModes?.[index] ?? 'Essai ' + (index + 1)}</legend>
        {index === 1 && !readingModes && <Button type="button" size="sm" variant="outline" disabled={disabled || !trials[0].task.trim() || !!trial.task.trim()}
          onClick={() => onEdit(1, 'task', trials[0].task)}>Reprendre la situation du premier essai</Button>}
        {fields.map(field => {
          const id = 'diagnostic-trial-' + index + '-' + field;
          const { label, hint, limit } = diagnosticTrialFields[field];
          return <div key={field}>
            <label htmlFor={id} className="text-sm font-medium">{label}</label>
            <Textarea id={id} aria-describedby={id + '-hint'} rows={field === 'observation' ? 3 : 2}
              maxLength={limit} value={trial[field]} disabled={disabled} onChange={event => onEdit(index, field, event.target.value)} />
            <p id={id + '-hint'} className="text-xs text-muted-foreground">{hint}</p>
          </div>;
        })}
      </fieldset>)}
    </div>
    {trials.some(trial => trial.observation.trim().length > diagnosticTrialFields.observation.limit) &&
      <p role="status" className="text-sm">Raccourcissez le relevé pour pouvoir analyser les deux essais.</p>}
  </section>;
}
