'use client';

import { Button } from '@/components/ui/button';
import { draftStepsForReview, isInterviewDraftComplete, type InterviewResumeTarget } from '@/lib/interview-draft-path';
import type { InterviewDraftRead } from '@/lib/interview-draft-repository';
import { nextObservations, type NextObservation } from '@/lib/ppi-next-observations';
import type { Student } from '@/types';

interface Props {
  student: Student;
  disabled: boolean;
  draftRead: InterviewDraftRead;
  onReloadDraft: () => void;
  onResume: (target: InterviewResumeTarget) => void;
  onObservation?: (observation: NextObservation) => void;
}

export function PpiFollowUpPanel({ student, disabled, draftRead, onReloadDraft, onResume, onObservation }: Props) {
  const savedDraft = draftRead.status === 'ready' ? draftRead.draft : null;
  const draft = savedDraft && !isInterviewDraftComplete(student, savedDraft) ? savedDraft : null;
  const error = draftRead.status === 'error';
  const steps = draft ? draftStepsForReview(student, draft) : [];
  const observations = onObservation ? nextObservations(student, draft) : [];
  return <>
    {(draft || error) && <section aria-labelledby="ulis-review-draft" className="space-y-2 rounded-lg border bg-card p-4">
      <h2 id="ulis-review-draft" className="text-lg font-semibold">Entretien à reprendre</h2>
      {error ? <>
        <p role="status" className="text-sm">Le brouillon n’a pas pu être chargé.</p>
        <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={onReloadDraft}>
          Recharger le brouillon
        </Button>
      </> : draft && (steps.length ? <ul className="divide-y">
        {steps.map(step => <li key={step.key} className="flex flex-wrap items-start justify-between gap-2 py-2">
          <div>
            <p className="font-medium">{step.label}{step.deferred && <small className="ml-2 text-muted-foreground">Reportée</small>}</p>
            <p className="text-sm text-muted-foreground">{step.hasProposal ? 'Une formulation est prête à relire.' : step.question}</p>
            {step.hasRequest && <p className="text-sm text-muted-foreground">Demande d’observation préparée</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={disabled} aria-label={'Reprendre la rubrique · ' + step.label}
              onClick={() => onResume({ revision: draft.revision, key: step.key })}>Reprendre la rubrique</Button>
            {step.canRequest && !step.hasProposal && <Button type="button" size="sm" variant="outline" disabled={disabled}
              aria-label={(step.hasRequest ? 'Relire la demande · ' : 'Préparer une demande · ') + step.label}
              onClick={() => onResume({ revision: draft.revision, key: step.key, requestObservation: true })}>
              {step.hasRequest ? 'Relire la demande' : 'Préparer une demande'}
            </Button>}
          </div>
        </li>)}
      </ul> : <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => onResume({ revision: draft.revision })}>
        {draft.state.stage === 'narrative' ? 'Reprendre le récit' : 'Reprendre l’entretien'}
      </Button>)}
    </section>}
    {onObservation && <ObservationList items={observations} disabled={disabled} onObservation={onObservation} />}
  </>;
}

function ObservationList({ items, disabled, onObservation }: {
  items: NextObservation[];
  disabled: boolean;
  onObservation: NonNullable<Props['onObservation']>;
}) {
  const groups = [
    { title: 'Évaluations en classe à consigner', items: items.filter(item => item.kind === 'classroomReview'), open: true },
    { title: 'Observations à réaliser', items: items.filter(item => item.kind === 'diagnostic' || item.kind === 'followUp'), open: true },
    { title: 'Préparations à relire', items: items.filter(item => item.kind === 'outdated'), open: false },
  ].filter(group => group.items.length);
  return <>{groups.map(group => <details key={group.title} open={group.open} className="space-y-2 rounded-lg border bg-card p-4">
    <summary className="cursor-pointer font-semibold">{group.title} · {group.items.length}</summary>
    <ul className="divide-y">
      {group.items.map(item => {
        const action = item.kind === 'classroomReview' ? 'Consigner l’évaluation en classe'
          : item.kind === 'outdated' ? item.needsReview ? 'Renseigner le bilan' : 'Relire la préparation' : 'Relever l’observation';
        return <li key={item.key} className="flex flex-wrap items-start justify-between gap-2 py-2">
          <div className="min-w-0 flex-1 basis-48 [overflow-wrap:anywhere]">
            <p className="font-medium">{item.label}</p>
            <p className="text-sm text-muted-foreground">{item.context}</p>
            <p className="line-clamp-3 whitespace-pre-line text-sm">{item.detail}</p>
          </div>
          <Button type="button" size="sm" variant="outline" aria-label={action + ' · ' + item.label + ' · ' + item.context}
            disabled={disabled} onClick={() => onObservation(item)}>{action}</Button>
        </li>;
      })}
    </ul>
  </details>)}</>;
}
