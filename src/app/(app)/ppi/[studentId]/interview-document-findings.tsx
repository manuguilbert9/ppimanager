import { Button } from '@/components/ui/button';
import { documentCategories, documentCategoryLabels, type DocumentFinding } from '@/lib/interview-documents';

export function InterviewDocumentFindings({ findings, onUse }: {
  findings: DocumentFinding[];
  onUse?: (finding: DocumentFinding) => void;
}) {
  if (!findings.length) return null;
  return <details className="space-y-3 rounded-md border bg-card p-3">
    <summary className="cursor-pointer font-medium">Informations de préparation ({findings.length})</summary>
    {documentCategories.map(category => {
      const entries = findings.filter(finding => finding.category === category);
      if (!entries.length) return null;
      return <section key={category} className="space-y-2">
        <h3 className="text-sm font-semibold">{documentCategoryLabels[category]}</h3>
        <ul className="divide-y rounded-md border">
          {entries.map((entry, index) => <li key={index} className="space-y-1 p-2.5 text-sm">
            <p className="whitespace-pre-wrap">{entry.text}</p>
            <p className="text-xs text-muted-foreground">{entry.sources.length ? entry.sources.join(' · ') : 'Ajout manuel'}</p>
            {onUse && <Button type="button" size="sm" variant="outline" onClick={() => onUse(entry)}>Ajouter à la réponse</Button>}
          </li>)}
        </ul>
      </section>;
    })}
  </details>;
}
