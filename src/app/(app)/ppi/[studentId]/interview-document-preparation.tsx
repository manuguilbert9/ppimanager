'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { FileText, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { analyseInterviewDocument } from '@/ai/interview/analyse-document';
import { auth } from '@/lib/firebase';
import { combineDocumentFindings, documentCategories, documentCategoryLabels, documentFindingsSchema, documentTextChunks,
  MAX_DOCUMENT_FINDINGS, MAX_DOCUMENT_FINDING_TEXT, MAX_DOCUMENT_TEXT, MAX_INTERVIEW_DOCUMENTS,
  type DocumentCategory, type DocumentFinding } from '@/lib/interview-documents';
import { interviewTextMask } from '@/lib/interview-privacy';
import { DocumentReadIssue, readInterviewDocument } from '@/lib/read-interview-document';
import type { Student } from '@/types';

type PreparedDocument = {
  id: string;
  name: string;
  text: string;
  warning: string;
  error: string;
  analysed: boolean;
};

type EditableFinding = DocumentFinding & { id: string };

export function InterviewDocumentPreparation({ student, retained, onConfirm, onCancel }: {
  student: Student;
  retained: DocumentFinding[];
  onConfirm: (findings: DocumentFinding[]) => void;
  onCancel: () => void;
}) {
  const [documents, setDocuments] = useState<PreparedDocument[]>([]);
  const [entries, setEntries] = useState<EditableFinding[]>(() => retained.map(entry => ({ ...entry, id: crypto.randomUUID() })));
  const [review, setReview] = useState(!!retained.length);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), [review]);

  function updateDocument(id: string, changes: Partial<PreparedDocument>) {
    setDocuments(current => current.map(item => item.id === id ? { ...item, ...changes } : item));
  }

  async function selectFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length || busy) return;
    if (files.length + documents.length > MAX_INTERVIEW_DOCUMENTS) {
      setError('Vous pouvez ajouter jusqu’à ' + MAX_INTERVIEW_DOCUMENTS + ' fichiers à la fois.');
      return;
    }
    const mask = interviewTextMask(student);
    setError('');
    try {
      for (const file of files) {
        const name = file.name.trim().slice(0, 255) || 'Document sans nom';
        const item = { id: crypto.randomUUID(), name, text: '', warning: '', error: '', analysed: false };
        setBusy('Lecture de ' + name);
        try {
          const read = await readInterviewDocument(file, message => setBusy(name + ' · ' + message));
          item.text = mask(read.text).trim();
          item.warning = read.warning;
        } catch (issue) {
          item.error = issue instanceof Error && issue.name === 'PasswordException'
            ? 'Ce PDF est protégé par un mot de passe. Sélectionnez une copie accessible.'
            : issue instanceof DocumentReadIssue ? issue.message
            : 'Ce fichier n’a pas pu être lu. Vérifiez le format ou sélectionnez une autre copie.';
        }
        setDocuments(current => [...current, item]);
      }
    } finally {
      setBusy('');
    }
  }

  async function analyse() {
    const pending = documents.filter(item => !item.analysed && item.text.trim());
    if (!pending.length || busy) return;
    setError('');
    setBusy('Préparation de l’analyse…');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        setError('Reconnectez-vous à PPIManager pour analyser les documents.');
        return;
      }
      let nextEntries = entries;
      let failed = false;
      for (const item of pending) {
        const passages = documentTextChunks(item.text);
        const findings: EditableFinding[] = [];
        updateDocument(item.id, { error: '' });
        try {
          for (const [index, passage] of passages.entries()) {
            setBusy(item.name + ' · Analyse du passage ' + (index + 1) + ' / ' + passages.length);
            const reply = await analyseInterviewDocument(passage, token);
            if ('error' in reply) throw new Error(reply.error);
            findings.push(...reply.findings.map(finding => ({ ...finding, id: crypto.randomUUID(), sources: [item.name] })));
          }
          nextEntries = combineDocumentFindings(nextEntries, findings);
          setEntries(nextEntries);
          updateDocument(item.id, { analysed: true, warning: [item.warning, !findings.length && 'Aucune information pédagogique proposée.'].filter(Boolean).join(' ') });
        } catch (issue) {
          failed = true;
          updateDocument(item.id, { error: issue instanceof Error ? issue.message : 'L’analyse a échoué. Réessayez.' });
        }
      }
      if (!failed) setReview(true);
    } catch {
      setError('L’analyse a été interrompue. Le texte préparé reste disponible.');
    } finally {
      setBusy('');
    }
  }

  function updateEntry(id: string, changes: Partial<DocumentFinding>) {
    setEntries(current => current.map(entry => entry.id === id ? { ...entry, ...changes } : entry));
  }

  function confirm() {
    const verified = documentFindingsSchema.safeParse(entries.map(({ category, text, sources }) => ({ category, text, sources })));
    if (!verified.success) {
      setError(entries.length > MAX_DOCUMENT_FINDINGS ? 'Gardez au maximum ' + MAX_DOCUMENT_FINDINGS + ' entrées.'
        : entries.some(entry => !entry.text.trim()) ? 'Complétez ou supprimez les entrées vides avant de continuer.'
          : 'La liste est trop volumineuse. Réduisez le nombre d’informations à conserver.');
      return;
    }
    onConfirm(verified.data);
  }

  return <section aria-labelledby="document-preparation-title" className="space-y-5 rounded-lg border bg-card p-4 sm:p-6">
    <div className="space-y-1">
      <h2 id="document-preparation-title" ref={heading} tabIndex={-1} className="text-xl font-semibold">
        {review ? 'Informations à conserver pour l’entretien' : 'Importer des documents'}
      </h2>
      <p className="text-sm text-muted-foreground">{review
        ? 'Ajoutez, modifiez ou supprimez les entrées. Les informations retenues seront consultables pendant l’entretien et conservées si vous enregistrez le brouillon.'
        : 'Sélectionnez jusqu’à ' + MAX_INTERVIEW_DOCUMENTS + ' GEVA-Sco, PIA ou autres écrits pédagogiques. PDF, y compris scannés, et Word (.docx) · 15 Mo par fichier.'}</p>
    </div>

    {review ? <>
      {documents.some(item => item.error || item.warning) && <ul aria-label="État de lecture des documents" className="space-y-1 text-sm text-muted-foreground">
        {documents.filter(item => item.error || item.warning).map(item =>
          <li key={item.id}><strong>{item.name}</strong> · {[item.warning, item.error].filter(Boolean).join(' ')}</li>)}
      </ul>}
      {entries.length === 0 && <p className="text-sm text-muted-foreground">Aucune information dans la liste. Vous pouvez ajouter une entrée manuellement.</p>}
      <ol className="space-y-3">
        {entries.map((entry, index) => <li key={entry.id} className="space-y-2 rounded-md border p-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 text-sm font-medium">
              Rubrique
              <select aria-label={'Rubrique de l’entrée ' + (index + 1)} className="mt-1 block w-full rounded-md border bg-background p-2"
                value={entry.category} onChange={event => updateEntry(entry.id, { category: event.target.value as DocumentCategory })}>
                {documentCategories.map(category => <option key={category} value={category}>{documentCategoryLabels[category]}</option>)}
              </select>
            </label>
            <Button type="button" variant="ghost" size="icon" aria-label={'Supprimer l’entrée ' + (index + 1)}
              onClick={() => setEntries(current => current.filter(item => item.id !== entry.id))}>
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <Textarea aria-label={'Information ' + (index + 1)} rows={2} value={entry.text} maxLength={MAX_DOCUMENT_FINDING_TEXT}
            onChange={event => updateEntry(entry.id, { text: event.target.value })} />
          <p className="text-xs text-muted-foreground">{entry.sources.length ? entry.sources.join(' · ') : 'Ajout manuel'}</p>
        </li>)}
      </ol>
      <Button type="button" variant="outline" disabled={entries.length >= MAX_DOCUMENT_FINDINGS} onClick={() => {
        setEntries(current => [...current, { id: crypto.randomUUID(), category: 'autre', text: '', sources: [] }]);
      }}><Plus className="size-4" aria-hidden="true" /> Ajouter une entrée</Button>
    </> : <>
      <div className="space-y-1.5">
        <label htmlFor="interview-document-files" className="text-sm font-medium">Fichiers à lire</label>
        <Input id="interview-document-files" type="file" accept=".pdf,.docx" multiple disabled={!!busy} onChange={selectFiles} />
      </div>
      {documents.length > 0 && <p className="text-sm text-muted-foreground">La lecture des fichiers se fait dans votre navigateur. Vérifiez et corrigez le texte avant de l’envoyer à OpenAI. Les identifiants connus de la fiche ont été masqués.</p>}
      <ul className="space-y-3">
        {documents.map(item => <li key={item.id} className="space-y-2 rounded-md border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-sm font-medium"><FileText className="size-4 shrink-0" aria-hidden="true" />{item.name}</span>
            {item.analysed ? <span className="shrink-0 text-xs text-muted-foreground">Analysé</span> :
              <Button type="button" variant="ghost" size="icon" disabled={!!busy} aria-label={'Retirer ' + item.name}
                onClick={() => setDocuments(current => current.filter(document => document.id !== item.id))}>
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>}
          </div>
          {item.warning && <p className="text-sm text-muted-foreground">{item.warning}</p>}
          {item.error && <p role="alert" className="text-sm text-destructive">{item.error}</p>}
          {item.text && !item.analysed && <details>
            <summary className="cursor-pointer text-sm font-medium">Relire le texte à transmettre</summary>
            <Textarea aria-label={'Texte à transmettre pour ' + item.name} className="mt-2" rows={7} maxLength={MAX_DOCUMENT_TEXT}
              disabled={!!busy} value={item.text} onChange={event => updateDocument(item.id, { text: event.target.value })} />
          </details>}
        </li>)}
      </ul>
    </>}

    {busy && <p role="status" className="text-sm">{busy}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-2">
      {review ? <>
        <Button type="button" onClick={confirm}>Valider les informations</Button>
        <Button type="button" variant="outline" onClick={() => { setError(''); setReview(false); }}>Revenir aux documents</Button>
      </> : <>
        <Button type="button" disabled={!!busy || !documents.some(item => item.text.trim() && !item.analysed)} onClick={analyse}>
          Envoyer le texte à OpenAI pour analyse
        </Button>
        <Button type="button" variant="outline" disabled={!!busy} onClick={() => { setError(''); setReview(true); }}>
          {entries.length ? 'Relire les informations' : 'Saisir des informations manuellement'}
        </Button>
      </>}
      <Button type="button" variant="ghost" onClick={onCancel} disabled={!!busy}>Annuler</Button>
    </div>
  </section>;
}
