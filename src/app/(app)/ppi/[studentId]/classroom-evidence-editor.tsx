import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { assessmentDifferenceRequired, classroomAssessmentComparisons, classroomAssessmentComparisonSchema, classroomEvidenceFields,
  maxClassroomObservations, newClassroomObservation, type ClassroomEvidenceDraft, type ClassroomObservationDraft } from '@/lib/interview-transfer';

const observedFields = ['session', 'task', 'support', 'supportUsed', 'observation'] as const;
const fieldHints = {
  session: '',
  task: '',
  support: 'Par exemple, une fiche à portée de main ou un adulte disponible.',
  supportUsed: 'Indiquez qui a utilisé ou apporté l’aide, et à quel moment. Par exemple, l’élève consulte la fiche après un rappel de l’AESH.',
  observation: 'Si le geste a changé après une aide, décrivez ce que l’élève a fait avant et après.',
} as const;

export function classroomObservationFieldId(index: number, field: keyof ClassroomObservationDraft) {
  return 'classroom-evidence-' + (index ? index + '-' : '') + field;
}

function ClassroomObservationFields({ value, index, disabled, compare, onEdit }: {
  value: ClassroomObservationDraft;
  index: number;
  disabled: boolean;
  compare: boolean;
  onEdit: (value: ClassroomObservationDraft) => void;
}) {
  const relationId = classroomObservationFieldId(index, 'assessmentComparison');
  return <>{observedFields.map(field => {
    const { label, limit } = classroomEvidenceFields[field];
    if (field === 'supportUsed' && value.supportUsed === undefined) return null;
    const legacySupport = field === 'support' && value.supportUsed === undefined;
    const hint = legacySupport ? '' : fieldHints[field];
    const id = classroomObservationFieldId(index, field);
    const tooLong = (value[field]?.trim().length ?? 0) > limit;
    return <div key={field}>
      <label htmlFor={id} className="text-sm font-medium">{legacySupport ? 'Support disponible et aide apportée' : label}</label>
      {hint && <p id={id + '-hint'} className="mb-1 text-sm text-muted-foreground">{hint}</p>}
      <Textarea id={id} value={value[field] ?? ''} rows={field === 'session' ? 1 : field === 'observation' ? 3 : 2}
        aria-invalid={tooLong} aria-describedby={tooLong ? id + '-length' : hint ? id + '-hint' : undefined}
        maxLength={limit} disabled={disabled} onChange={event => onEdit({ ...value, [field]: event.target.value })} />
      {tooLong && <p id={id + '-length'} role="status" className="text-sm">Raccourcissez ce champ pour pouvoir analyser le relevé.</p>}
    </div>;
  })}
    {compare && <div className="space-y-2">
      <label htmlFor={relationId} className="block text-sm font-medium">Lien avec l’évaluation prévue</label>
      <select id={relationId} value={value.assessmentComparison ?? ''} disabled={disabled} className="w-full rounded border bg-background p-2 text-sm"
        onChange={event => {
          const kind = classroomAssessmentComparisonSchema.safeParse(event.target.value).data;
          const { assessmentComparison, assessmentDifference, ...facts } = value;
          onEdit({ ...facts, ...(kind ? { assessmentComparison: kind } : {}),
            ...(assessmentDifferenceRequired(kind) && assessmentDifference !== undefined ? { assessmentDifference } : {}) });
        }}>
        <option value="">Choisir un lien si vous l’avez relevé</option>
        {Object.entries(classroomAssessmentComparisons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      {assessmentDifferenceRequired(value.assessmentComparison) && <>
        <label htmlFor={classroomObservationFieldId(index, 'assessmentDifference')} className="block text-sm font-medium">
          {classroomEvidenceFields.assessmentDifference.label}
        </label>
        <p id={relationId + '-hint'} className="text-sm text-muted-foreground">Précisez, par exemple, une quantité différente, un rappel ou une aide qui n’était pas disponible.</p>
        <Textarea id={classroomObservationFieldId(index, 'assessmentDifference')} rows={2}
          aria-describedby={relationId + '-hint'} maxLength={classroomEvidenceFields.assessmentDifference.limit}
          disabled={disabled} value={value.assessmentDifference ?? ''}
          onChange={event => onEdit({ ...value, assessmentDifference: event.target.value })} />
      </>}
    </div>}
  </>;
}

export function ClassroomEvidenceEditor({ value, assessment, disabled, onChange }: {
  value: ClassroomEvidenceDraft;
  assessment?: string;
  disabled: boolean;
  onChange: (value: ClassroomEvidenceDraft) => void;
}) {
  const additional = value.additional ?? [];
  const hasComparison = [value, ...additional].some(row => !!row.assessmentComparison);
  const outdated = hasComparison && value.assessmentReference !== assessment;
  const compare = !!assessment || outdated;
  function update(next: ClassroomEvidenceDraft) {
    const hasReference = [next, ...(next.additional ?? [])].some(row => !!row.assessmentComparison);
    const { assessmentReference, ...draft } = next;
    const reference = value.assessmentReference ?? assessment;
    onChange({ ...draft, ...(hasReference && reference ? { assessmentReference: reference } : {}) });
  }

  function keepObservation(row: ClassroomObservationDraft) {
    const { assessmentComparison, assessmentDifference, ...facts } = row;
    return { ...facts, observation: [row.observation, assessmentDifference?.trim()].filter(Boolean).join('\n') };
  }

  function clearComparison() {
    const { assessmentReference, additional: otherRows, ...firstRow } = value;
    onChange({ ...keepObservation(firstRow), status: value.status, pendingNote: value.pendingNote,
      ...(otherRows?.length ? { additional: otherRows.map(keepObservation) } : {}) });
  }

  return <section id="classroom-evidence-editor" aria-label="Relevé de classe" className="space-y-3 rounded border bg-muted/40 p-3">
    {(assessment || outdated) && <div className="space-y-1 rounded border bg-background p-3 text-sm [overflow-wrap:anywhere]">
      <p className="font-medium">Évaluation prévue</p>
      <p className="whitespace-pre-wrap">{assessment || 'L’évaluation a été retirée de cette priorité.'}</p>
      {outdated ? <>
        <details><summary className="cursor-pointer">Évaluation consultée lors de la saisie</summary>
          <p className="mt-1 whitespace-pre-wrap">{value.assessmentReference}</p>
        </details>
        <p role="status">Le repère a changé depuis ce relevé. Relisez le lien avec chaque essai.</p>
        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => assessment
          ? onChange({ ...value, assessmentReference: assessment })
          : clearComparison()}>
          {assessment ? 'Utiliser l’évaluation actuelle' : 'Conserver les observations seules'}
        </Button>
      </> : value.status === 'observed' &&
        <p className="text-muted-foreground">Après avoir décrit l’essai, indiquez si le geste, la tâche et les aides correspondent à ce qui était prévu.</p>}
    </div>}
    <div>
      <label htmlFor="classroom-evidence-status" className="block text-sm font-medium">Observation en classe de référence</label>
      <select id="classroom-evidence-status" value={value.status} disabled={disabled} className="rounded border bg-background p-2 text-sm"
        onChange={event => onChange({ ...value, status: event.target.value === 'pending' ? 'pending' : 'observed' })}>
        <option value="observed">Une situation a été observée</option>
        <option value="pending">La situation reste à observer</option>
      </select>
    </div>
    {value.status === 'observed' ? <>
      <fieldset className="min-w-0 space-y-3 rounded border bg-card p-3">
        <legend className="px-1 text-sm font-medium">Relevé de classe 1</legend>
        <ClassroomObservationFields value={value} index={0} disabled={disabled} compare={compare}
          onEdit={row => update({ ...row, status: value.status, pendingNote: value.pendingNote,
            ...(value.additional?.length ? { additional: value.additional } : {}) })} />
      </fieldset>
      {additional.map((item, index) => <fieldset key={index} className="min-w-0 space-y-3 rounded border bg-card p-3">
        <legend className="px-1 text-sm font-medium">Relevé de classe {index + 2}</legend>
        <ClassroomObservationFields value={item} index={index + 1} disabled={disabled} compare={compare}
          onEdit={row => update({ ...value,
            additional: additional.map((entry, order) => order === index ? row : entry),
          })} />
        <Button type="button" size="sm" variant="outline" disabled={disabled}
          onClick={() => update({ ...value, additional: additional.filter((_, order) => order !== index) })}>
          Retirer le relevé {index + 2}
        </Button>
      </fieldset>)}
      {additional.some(item => !item.task.trim() || !item.observation.trim()) &&
        <p className="text-sm">Pour chaque relevé à analyser, précisez la situation et ce que l’élève a fait.</p>}
      {[value, ...additional].some(item => assessmentDifferenceRequired(item.assessmentComparison) && !item.assessmentDifference?.trim()) &&
        <p className="text-sm">Indiquez ce qui a changé dans l’essai pour que l’écart soit interprétable.</p>}
      {additional.length < maxClassroomObservations - 1 &&
        <Button type="button" variant="outline" disabled={disabled}
          onClick={() => onChange({ ...value, additional: [...additional, newClassroomObservation()] })}>
          Ajouter un relevé de classe
        </Button>}
    </> : <div>
      <label htmlFor="classroom-evidence-pendingNote" className="text-sm font-medium">{classroomEvidenceFields.pendingNote.label}</label>
      <Textarea id="classroom-evidence-pendingNote" rows={2} maxLength={classroomEvidenceFields.pendingNote.limit}
        value={value.pendingNote} disabled={disabled} onChange={event => onChange({ ...value, pendingNote: event.target.value })} />
    </div>}
  </section>;
}
