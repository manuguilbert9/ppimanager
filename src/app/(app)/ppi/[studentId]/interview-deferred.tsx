import { Button } from '@/components/ui/button';
import type { QuestionDraft } from '@/lib/interview-draft';
import { referencesFor } from '@/lib/interview-references';
import { canRequestObservation } from '@/lib/interview-observation-request';
import type { InterviewStep } from '@/lib/ppi-interview';

export function InterviewDeferred({ steps, topic, answers, busy, onResume }: {
  steps: InterviewStep[];
  topic: string;
  answers: Record<string, QuestionDraft>;
  busy: boolean;
  onResume: (key: string, prepareRequest?: boolean) => void;
}) {
  return <section aria-labelledby="interview-deferred-title" className="space-y-3 rounded-lg border bg-card p-4">
    <h3 id="interview-deferred-title" className="font-semibold">Préparer la reprise</h3>
    <p className="text-sm">Enregistrez le brouillon pour retrouver ces rubriques, vos réponses en cours et les relances associées.</p>
    <ul className="space-y-3">
      {steps.map(step => {
        const draft = answers[step.cell.key];
        const reference = step.direct || draft?.proposal != null ? undefined : referencesFor(topic, step.label)[0];
        return <li key={step.cell.key} className="space-y-2 border-t pt-3">
          <h4 className="font-medium">{step.label}{step.optional && <small className="ml-2 text-muted-foreground">Facultative</small>}</h4>
          <p className="text-sm">{draft?.proposal != null ? 'Une formulation est prête à relire.' : draft?.followUp || step.question}</p>
          {draft?.proposal == null && <p className="text-sm text-muted-foreground">{draft?.teaching || step.guidance}</p>}
          {reference && <details className="text-sm">
            <summary className="cursor-pointer">Repère pédagogique</summary>
            <p className="mt-1">{reference.tip}</p>
            <p className="mt-1 text-xs text-muted-foreground">{reference.source}, {reference.locator}</p>
          </details>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" aria-label={`Reprendre · ${step.label}`}
              disabled={busy} onClick={() => onResume(step.cell.key)}>Reprendre cette rubrique</Button>
            {canRequestObservation(step) && draft?.proposal == null && <Button type="button" size="sm" variant="outline"
              aria-label={'Préparer une demande · ' + step.label} disabled={busy} onClick={() => onResume(step.cell.key, true)}>
              Préparer une demande
            </Button>}
          </div>
        </li>;
      })}
    </ul>
  </section>;
}
