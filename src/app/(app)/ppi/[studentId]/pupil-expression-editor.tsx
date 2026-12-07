import { Textarea } from '@/components/ui/textarea';
import { pupilExpressionFields, pupilExpressionModes, type PupilExpressionDraft } from '@/lib/interview-perspectives';

const fields = ['task', 'prompt', 'response', 'use'] as const;
const hints = {
  task: 'Repartez d’une tâche, d’un geste ou d’une production précise.',
  prompt: 'Si un adulte a posé une question ou présenté des options, précisez lesquelles.',
  response: 'Reprenez les mots de l’élève ou décrivez son geste.',
  use: 'Renseignez ce que l’élève a réellement fait avec le support, si quelqu’un l’a observé. Précisez le rôle de cette personne si vous le connaissez.',
} as const;

export function PupilExpressionEditor({ value, disabled, onChange }: {
  value: PupilExpressionDraft;
  disabled: boolean;
  onChange: (value: PupilExpressionDraft) => void;
}) {
  return <section id="pupil-expression-editor" aria-label="Réponse de l’élève en situation" className="space-y-3 rounded border bg-muted/40 p-3">
    <div>
      <label htmlFor="pupil-expression-mode" className="block text-sm font-medium">Mode d’expression</label>
      <select id="pupil-expression-mode" value={value.mode} disabled={disabled}
        className="w-full rounded border bg-background p-2 text-sm"
        onChange={event => onChange({ ...value, mode: event.target.value as PupilExpressionDraft['mode'] })}>
        <option value="">Non renseigné</option>
        {Object.entries(pupilExpressionModes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </div>
    {fields.map(field => {
      const { label, limit } = pupilExpressionFields[field];
      const id = 'pupil-expression-' + field;
      const tooLong = value[field].trim().length > limit;
      return <div key={field}>
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        <p id={id + '-hint'} className="mb-1 text-sm text-muted-foreground">{hints[field]}</p>
        <Textarea id={id} value={value[field]} rows={field === 'response' ? 3 : 2}
          aria-invalid={tooLong} aria-describedby={tooLong ? id + '-length' : id + '-hint'}
          maxLength={limit} disabled={disabled} onChange={event => onChange({ ...value, [field]: event.target.value })} />
        {tooLong && <p id={id + '-length'} role="status" className="text-sm">Raccourcissez ce champ avant de l’analyser.</p>}
      </div>;
    })}
  </section>;
}
