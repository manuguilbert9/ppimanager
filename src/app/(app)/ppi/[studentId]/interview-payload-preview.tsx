export function InterviewPayloadPreview({ sections, title = 'Vérifier le texte transmis à OpenAI' }:
  { sections: { label: string; text?: string }[]; title?: string }) {
  const filled = sections.filter(section => section.text?.trim());
  if (!filled.length) return null;
  return <details className="rounded border bg-muted/40 p-3 text-sm">
    <summary className="cursor-pointer">{title}</summary>
    <dl className="mt-2 space-y-3">
      {filled.map(section => <div key={section.label}>
        <dt className="font-medium">{section.label}</dt>
        <dd className="whitespace-pre-wrap">{section.text}</dd>
      </div>)}
    </dl>
  </details>;
}
