import { z } from 'zod';

export const MAX_INTERVIEW_DOCUMENTS = 8;
export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;
export const MAX_DOCUMENT_PAGES = 30;
export const MAX_DOCUMENT_TEXT = 80_000;
export const MAX_DOCUMENT_ANALYSIS_TEXT = 12_000;
export const MAX_DOCUMENT_FINDING_TEXT = 600;
export const MAX_DOCUMENT_FINDINGS = 120;

export const documentCategories = ['contexte', 'apprentissages', 'points-appui', 'besoins', 'autonomie',
  'amenagements', 'objectifs', 'bilan', 'autre'] as const;

export const documentCategoryLabels: Record<DocumentCategory, string> = {
  contexte: 'Contexte et parcours scolaire',
  apprentissages: 'Apprentissages et compétences',
  'points-appui': 'Points d’appui et intérêts',
  besoins: 'Difficultés et besoins',
  autonomie: 'Autonomie, communication et vie scolaire',
  amenagements: 'Aides, aménagements et accompagnements',
  objectifs: 'Objectifs et actions prévues',
  bilan: 'Bilan, progrès et éléments à vérifier',
  autre: 'Autre information pédagogique',
};

export const proposedFindingSchema = z.object({
  category: z.enum(documentCategories),
  text: z.string().trim().min(1).max(MAX_DOCUMENT_FINDING_TEXT),
}).strict();

export const documentFindingSchema = proposedFindingSchema.extend({
  sources: z.array(z.string().trim().min(1).max(255)).max(24),
});

export const documentFindingsSchema = z.array(documentFindingSchema).max(MAX_DOCUMENT_FINDINGS)
  .refine(findings => JSON.stringify(findings).length <= 120_000);
export type DocumentCategory = typeof documentCategories[number];
export type DocumentFinding = z.infer<typeof documentFindingSchema>;

export function documentTextChunks(text: string) {
  const chunks: string[] = [];
  let remaining = text.trim();
  while (remaining.length > MAX_DOCUMENT_ANALYSIS_TEXT) {
    const limit = MAX_DOCUMENT_ANALYSIS_TEXT;
    const newline = remaining.lastIndexOf('\n', limit);
    const space = remaining.lastIndexOf(' ', limit);
    const cut = newline >= limit / 2 ? newline : space >= limit / 2 ? space : limit;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trimStart();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

export function combineDocumentFindings<T extends DocumentFinding>(previous: T[], incoming: T[]) {
  const findings = new Map<string, T>();
  for (const entry of [...previous, ...incoming]) {
    const key = entry.category + ':' + entry.text.normalize('NFC').replace(/\s+/gu, ' ').trim().toLocaleLowerCase('fr');
    const existing = findings.get(key);
    findings.set(key, existing ? { ...existing, sources: [...new Set([...existing.sources, ...entry.sources])] } : entry);
  }
  return [...findings.values()];
}

export function formatDocumentFinding(finding: DocumentFinding) {
  const source = finding.sources.length ? 'Document importé · ' + finding.sources.join(', ') : 'Note de préparation';
  return source + ' — ' + finding.text;
}