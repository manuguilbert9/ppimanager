import { completeExtraLabels, completeInterviewLines } from '@/lib/interview-complete';
import { completeInterviewExtras, type CompleteInterviewChoice } from '@/lib/interview-draft';
import { interviewDomains } from '@/lib/ppi-interview';
import type { Student } from '@/types';

export function CompleteInterviewSetup({ student, choice, onChange }: {
  student: Student;
  choice: CompleteInterviewChoice;
  onChange: (choice: CompleteInterviewChoice) => void;
}) {
  return <div className="space-y-4">
    <p className="text-sm">Les renseignements déjà présents seront repris. Choisissez les priorités et les observations à aborder pendant le même entretien.</p>
    <fieldset className="space-y-2">
      <legend className="font-medium">Priorités du projet individualisé</legend>
      {completeInterviewLines(student).map((line, index) => {
        const lineKey = line.cells[0].key;
        const priority = choice.priorities.find(item => item.lineKey === lineKey);
        return <label key={lineKey} className="block text-sm">
          Priorité {index + 1}{line.need ? ' · ' + line.need : ''}
          <select className="mt-1 block w-full rounded-md border bg-background p-2" value={priority?.domain ?? ''} onChange={event => {
            const domain = event.target.value;
            const changes = new Map(choice.priorities.map(item => [item.lineKey, item]));
            if (domain) changes.set(lineKey, { lineKey, domain });
            else changes.delete(lineKey);
            onChange({ ...choice, priorities: [...changes.values()] });
          }}>
            <option value="">Laisser cette ligne disponible</option>
            {interviewDomains.filter(domain => !line.domain || domain.title === line.domain)
              .map(domain => <option key={domain.title}>{domain.title}</option>)}
          </select>
        </label>;
      })}
    </fieldset>
    <details className="rounded-md border px-3">
      <summary className="cursor-pointer py-3 font-medium">Autres domaines à observer</summary>
      <fieldset aria-label="Autres domaines à observer" className="grid gap-1 pb-3 sm:grid-cols-2">
        {interviewDomains.map(domain => {
          const included = choice.priorities.some(priority => priority.domain === domain.title);
          return <label key={domain.title} className="flex items-center gap-2 text-sm max-md:min-h-11">
            <input type="checkbox" className="h-4 w-4 shrink-0" checked={included || choice.domains.includes(domain.title)} disabled={included}
              onChange={event => onChange({ ...choice, domains: event.target.checked
                ? [...choice.domains, domain.title] : choice.domains.filter(title => title !== domain.title) })} />
            {domain.title}{included ? ' · dans les priorités' : ''}
          </label>;
        })}
      </fieldset>
    </details>
    <details className="rounded-md border px-3">
      <summary className="cursor-pointer py-3 font-medium">Bilans et autres sections</summary>
      <fieldset aria-label="Autres sections à renseigner" className="space-y-1 pb-3">
      {completeInterviewExtras.map(extra => <label key={extra} className="flex items-center gap-2 text-sm max-md:min-h-11">
        <input type="checkbox" className="h-4 w-4 shrink-0" checked={choice.extras.includes(extra)} onChange={event =>
          onChange({ ...choice, extras: event.target.checked
            ? [...choice.extras, extra] : choice.extras.filter(id => id !== extra) })} />
        {completeExtraLabels[extra]}
      </label>)}
      <label className="flex items-center gap-2 text-sm max-md:min-h-11">
        <input type="checkbox" className="h-4 w-4 shrink-0" checked={choice.includeReview}
          onChange={event => onChange({ ...choice, includeReview: event.target.checked })} />
        Bilans des priorités et bilan annuel
      </label>
      </fieldset>
    </details>
  </div>;
}
