
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import type { ExtractedData } from '@/types/schemas';
import { extractDataFromText } from '@/ai/flows/extract-data-flow';
import { auth } from '@/lib/firebase';
import { interviewTextMask } from '@/lib/interview-privacy';
import type { Student } from '@/types';

interface TextImporterProps {
  student: Student;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (data: ExtractedData) => Promise<void>;
}

const fieldLabels: Record<string, string> = {
  firstName: 'Prénom', lastName: 'Nom', birthDate: 'Date de naissance', school: 'Établissement', level: 'Niveau',
  title: 'Intitulé', name: 'Nom', phone: 'Téléphone', email: 'E-mail', street: 'Rue', postalCode: 'Code postal', city: 'Ville',
  disabilityNatures: 'Diagnostics mentionnés', associatedDisorders: 'Troubles associés', medicalNeeds: 'Besoins médicaux',
  motorSkills: 'Motricité', communicationSkills: 'Communication', hobbies: 'Centres d’intérêt',
  academicSkills: 'Compétences scolaires', cognitiveStrengths: 'Points d’appui cognitifs', socialSkills: 'Habiletés sociales',
  exploitableInterests: 'Intérêts mobilisables', cognitiveDifficulties: 'Difficultés cognitives', schoolDifficulties: 'Difficultés scolaires',
  motorDifficulties: 'Difficultés motrices', socioEmotionalDifficulties: 'Difficultés socio-émotionnelles',
};

function reviewGroups({ familyContacts, globalProfile, strengths, difficulties, ...identity }: ExtractedData) {
  const groups = [
    { title: 'Identité et scolarité', values: identity },
    ...(familyContacts ?? []).map((values, index) => ({ title: 'Contact familial ' + (index + 1), values })),
    { title: 'Profil général', values: globalProfile },
    { title: 'Points d’appui', values: strengths },
    { title: 'Difficultés', values: difficulties },
  ];
  return groups.flatMap(({ title, values }) => {
    const fields = Object.entries(values ?? {}).flatMap(([key, value]) => {
      const entries = Array.isArray(value) ? value.filter(entry => entry.trim()) : value?.trim() ? [value] : [];
      return entries.length ? [{ key, entries }] : [];
    });
    return fields.length ? [{ title, fields }] : [];
  });
}

export function TextImporter({ student, open, onOpenChange, onImport }: TextImporterProps) {
  const [source, setSource] = useState('');
  const [includeIdentity, setIncludeIdentity] = useState(false);
  const [prepared, setPrepared] = useState<{ text: string; includeIdentity: boolean }>();
  const [result, setResult] = useState<ExtractedData>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const groups = result ? reviewGroups(result) : [];

  async function analyse() {
    if (!prepared?.text.trim()) return;
    setBusy(true);
    setError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) { setError('Reconnectez-vous à PPIManager pour analyser ce texte.'); return; }
      const reply = await extractDataFromText({ ...prepared, text: prepared.text.trim() }, token);
      if ('error' in reply) setError(reply.error);
      else setResult(reply.data);
    } catch { setError('L’analyse OpenAI n’a pas abouti. Le texte reste disponible.'); }
    finally { setBusy(false); }
  }

  async function apply() {
    if (!result || !groups.length) return;
    setBusy(true);
    setError('');
    try {
      await onImport(result);
      onOpenChange(false);
      setSource('');
      setPrepared(undefined);
      setResult(undefined);
      setIncludeIdentity(false);
    } catch { setError('La fiche n’a pas pu être mise à jour. Vous pouvez réessayer avec les mêmes informations.'); }
    finally { setBusy(false); }
  }

  return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] w-11/12 grid-cols-1 overflow-y-auto sm:w-full sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{result ? 'Relire les informations à importer' : 'Importer les données par analyse de texte'}</DialogTitle>
            <DialogDescription>
              {result ? 'Vérifiez les informations extraites avant de les ajouter à la fiche historique.' : prepared
                ? 'Ce texte sera transmis à OpenAI quand vous lancerez l’analyse. Vous pouvez encore le modifier.'
                : 'Collez les passages utiles du GEVA-Sco ou du compte rendu pour préparer l’envoi à OpenAI.'}
            </DialogDescription>
          </DialogHeader>
          {result ? groups.length ? <div className="space-y-3">
            {groups.map(group => <section key={group.title} className="rounded border p-3">
              <h3 className="mb-2 font-semibold">{group.title}</h3>
              <dl className="space-y-2 text-sm [overflow-wrap:anywhere]">
                {group.fields.map(({ key, entries }) => <div key={key}>
                  <dt className="font-medium">{fieldLabels[key]}</dt>
                  <dd className="whitespace-pre-wrap">{entries.join('\n')}</dd>
                </div>)}
              </dl>
            </section>)}
          </div> : <p role="status">Aucune information à importer dans cet extrait.</p> : prepared ? <div className="grid gap-2">
            <label htmlFor="historical-import-request" className="font-medium">Texte à transmettre à OpenAI</label>
            <Textarea id="historical-import-request" rows={8} disabled={busy} value={prepared.text}
              onChange={event => setPrepared({ ...prepared, text: event.target.value })} />
          </div> : <div className="grid gap-2">
            <label htmlFor="historical-import-source" className="font-medium">Extrait du document</label>
            <Textarea id="historical-import-source" rows={8} value={source} onChange={event => setSource(event.target.value)} />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 size-4 shrink-0" checked={includeIdentity} onChange={event => setIncludeIdentity(event.target.checked)} />
              Inclure les renseignements d’identité et de contact dans l’analyse
            </label>
            {!includeIdentity && <p className="text-sm text-muted-foreground">Les identifiants connus de PPIManager sont masqués dans l’aperçu. Vérifiez le texte avant l’envoi.</p>}
            <a className="w-fit text-sm text-primary underline" href="https://chatgpt.com/g/g-689ca48c5530819198ff061fb06f1e49-gevasco-vers-ppimanager"
              target="_blank" rel="noopener noreferrer">Ouvrir l’outil GevaSco sur ChatGPT</a>
          </div>}
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          <DialogFooter>
            {prepared && <Button variant="outline" type="button" disabled={busy} onClick={() => {
              if (result) setResult(undefined);
              else setPrepared(undefined);
              setError('');
            }}>{result ? 'Revenir au texte transmis' : 'Revenir à l’extrait'}</Button>}
            {result ? <Button type="button" disabled={busy || !groups.length} onClick={apply}>
              {busy ? 'Enregistrement en cours…' : 'Importer dans la fiche'}
            </Button> : prepared ? <Button type="button" disabled={busy || !prepared.text.trim()} onClick={analyse}>
              {busy ? 'Analyse en cours…' : 'Envoyer à OpenAI pour analyse'}
            </Button> : <Button type="button" disabled={!source.trim()} onClick={() => {
              setPrepared({ includeIdentity, text: (includeIdentity ? source : interviewTextMask(student)(source)).trim() });
            }}>Préparer l’envoi</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
  );
}
