'use client';

import { useEffect, useRef, useState } from 'react';
import { GuidedInterview } from './guided-interview';
import { UlisReview } from './ulis-review';
import { PpiFollowUpPanel } from './ppi-follow-up-panel';
import type { Student } from '@/types';
import { Button } from '@/components/ui/button';
import { findUlisCell, getUlisTables, InvalidUlisDate, isUlisDateKey, prepareUlisChanges, readUlisCell, revisionCount, ulisPages, withUlisChanges } from '@/lib/ulis-template';
import type { UlisPriorityAssignment } from '@/lib/ulis-template';
import type { CreatedUlisRevision, PrepareUlisRevision } from '@/lib/ulis-revision';
import { diagnosticPositionPending } from '@/lib/ppi-diagnostic-criteria';
import type { SaveDiagnosticPreparation } from '@/lib/diagnostic-observation-preparation';
import type { InitialInterviewChoice, InterviewResumeTarget } from '@/lib/interview-draft-path';
import { watchInterviewDraft, type InterviewDraftRead } from '@/lib/interview-draft-repository';
import type { PlanRevision } from '@/lib/interview-plan-revision';
import { followUpKeys, type PriorityFollowUp, type RecordPriorityFollowUp, type SavePriorityFollowUp } from '@/lib/priority-follow-up';
import type { NextObservation } from '@/lib/ppi-next-observations';

interface Props {
  student: Student;
  onSave: (changes: Record<string, string>, onlyEmpty?: boolean, priority?: UlisPriorityAssignment, expected?: Record<string, string>) => Promise<void>;
  onCreateRevision: (input: PrepareUlisRevision) => Promise<CreatedUlisRevision>;
  onSaveDiagnosticPreparation: SaveDiagnosticPreparation;
  onSaveFollowUp: SavePriorityFollowUp;
  onRecordFollowUp: RecordPriorityFollowUp;
  onExport: (student: Student) => Promise<void>;
  onLegacy: () => void;
}

export function UlisForm({ student, onSave, onCreateRevision, onSaveDiagnosticPreparation, onSaveFollowUp, onRecordFollowUp, onExport, onLegacy }: Props) {
  const [interview, setInterview] = useState(false);
  const [review, setReview] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<string>();
  const [initialChoice, setInitialChoice] = useState<InitialInterviewChoice>();
  const [initialResume, setInitialResume] = useState<InterviewResumeTarget>();
  const openButton = useRef<HTMLButtonElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const returning = useRef<'interview' | 'review' | 'page' | null>(null);
  const editTarget = useRef('');
  const [pageNumber, setPageNumber] = useState(1);
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [extraRevisions, setExtraRevisions] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [invalidDateKey, setInvalidDateKey] = useState('');
  const [draftRead, setDraftRead] = useState<InterviewDraftRead>({ status: 'loading' });
  const [draftReadCount, setDraftReadCount] = useState(0);
  const page = ulisPages[pageNumber - 1];
  const dirty = Object.keys(changes).length > 0;
  const count = revisionCount(student) + extraRevisions;

  useEffect(() => watchInterviewDraft(student.id, draft => setDraftRead({ status: 'ready', draft }),
    () => setDraftRead({ status: 'error' })), [student.id, draftReadCount]);

  function reloadDraft() {
    setDraftRead({ status: 'loading' });
    setDraftReadCount(count => count + 1);
  }

  useEffect(() => {
    if (interview || review) return;
    if (editTarget.current) document.getElementById(editTarget.current)?.focus();
    else if (returning.current === 'interview') openButton.current?.focus();
    else if (returning.current === 'review') reviewButton.current?.focus();
    else if (returning.current === 'page') pageHeading.current?.focus();
    editTarget.current = '';
    returning.current = null;
  }, [interview, review, pageNumber]);

  useEffect(() => {
    if (invalidDateKey) document.getElementById(invalidDateKey)?.focus();
  }, [invalidDateKey, pageNumber]);

  function edit(key: string, value: string, initial: string) {
    if (!invalidDateKey || invalidDateKey === key) setMessage('');
    if (invalidDateKey === key) setInvalidDateKey('');
    setChanges(previous => {
      const next = { ...previous, [key]: value };
      if (value === initial) delete next[key];
      return next;
    });
  }

  function showWriteIssue(issue: unknown, fallback: string) {
    if (issue instanceof InvalidUlisDate) {
      const field = findUlisCell(student, issue.fieldKey, undefined, count);
      if (field) setPageNumber(field.pageNumber);
      setReview(false);
      setInvalidDateKey(issue.fieldKey);
      setMessage(issue.message);
    } else setMessage(fallback);
  }

  async function save() {
    if (['firstName', 'lastName'].some(key => key in changes && !changes[key].trim())) {
      setMessage('Le nom et le prénom doivent être renseignés.');
      return;
    }
    setBusy(true);
    try {
      await onSave(changes);
      setChanges({});
      setExtraRevisions(0);
      setInvalidDateKey('');
      setMessage('Modifications enregistrées.');
    } catch (issue) {
      showWriteIssue(issue, 'La sauvegarde a échoué. Vos modifications sont encore disponibles.');
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    setBusy(true);
    try {
      await onExport(withUlisChanges(student, prepareUlisChanges(changes)));
    } catch (issue) {
      showWriteIssue(issue, 'Le document Word n’a pas pu être généré.');
    } finally {
      setBusy(false);
    }
  }

  function openInterview(key?: string, resumeTarget?: InterviewResumeTarget, planRevision?: PlanRevision,
    plannedObservation?: PriorityFollowUp, classroomReview?: true) {
    if (dirty) { setMessage('Enregistrez vos modifications dans la trame avant de commencer l’entretien.'); return; }
    const field = key ? findUlisCell(student, key) : undefined;
    if (key && !field) { setMessage('Cette rubrique n’est plus disponible.'); return; }
    setInitialChoice(field ? {
      mode: 'row', pageNumber: field.pageNumber, rowKey: field.table.rows[field.rowIndex].cells[0].key, cellKey: key,
      ...(planRevision ? { planRevision } : {}),
      ...(plannedObservation ? { plannedObservation } : {}),
      ...(classroomReview ? { classroomReview } : {}),
    } : undefined);
    setInitialResume(resumeTarget);
    setMessage('');
    setInterview(true);
  }

  function startFollowUp(line: string, preparation: PriorityFollowUp) {
    const keys = followUpKeys(line);
    if (keys) openInterview(keys.review, undefined, undefined, preparation);
  }

  function startClassroomEvaluation(key: string) {
    openInterview(key, undefined, undefined, undefined, true);
  }

  function openNextObservation(item: NextObservation) {
    if (item.kind === 'followUp') {
      startFollowUp(item.key, item.preparation);
    } else if (item.kind === 'classroomReview') {
      startClassroomEvaluation(item.key);
    } else if (item.kind === 'diagnostic' || item.needsReview) {
      openInterview(item.kind === 'diagnostic' ? item.key : item.reviewKey);
    } else {
      setReviewTarget(item.key);
      setMessage('');
      setReview(true);
    }
  }

  if (interview) return <GuidedInterview student={student} onSave={onSave} onCreateRevision={onCreateRevision}
    draftRead={draftRead} onReloadDraft={reloadDraft}
    onSaveDiagnosticPreparation={onSaveDiagnosticPreparation} onSaveFollowUp={onSaveFollowUp} onRecordFollowUp={onRecordFollowUp}
    initialChoice={initialChoice} initialResume={initialResume} closeLabel={review ? 'Revenir à la relecture' : undefined}
    onReviewBeforeExport={review ? undefined : () => { setReviewTarget(undefined); setReview(true); setInterview(false); }}
    onClose={() => { returning.current = review ? null : 'interview'; setInterview(false); }} />;
  if (review) return <UlisReview student={withUlisChanges(student, changes)} message={message} busy={busy} dirty={dirty}
    draftRead={draftRead} onReloadDraft={reloadDraft}
    reviewTarget={reviewTarget} onSaveFollowUp={onSaveFollowUp} onRecordFollowUp={startFollowUp} onCreateRevision={onCreateRevision}
    onExport={download} onSave={save} onSaveCorrection={(correction, expected) => onSave(correction, false, undefined, expected)}
    onInterview={openInterview} onResume={target => openInterview(undefined, target)} onObservation={openNextObservation}
    onAnnualReview={() => {
      setInitialChoice({ mode: 'annual' });
      setInitialResume(undefined);
      setMessage('');
      setInterview(true);
    }}
    onClassroomEvaluation={startClassroomEvaluation}
    onRefine={(key, revision) => openInterview(key, undefined, revision)}
    onPage={number => { returning.current = 'page'; setPageNumber(number); setReview(false); }}
    onEdit={key => {
      const field = findUlisCell(student, key, undefined, count);
      if (!field) return;
      editTarget.current = key;
      setPageNumber(field.pageNumber);
      setReview(false);
    }} onClose={() => { returning.current = 'review'; setReview(false); }} />;
  return (
    <section aria-labelledby="ulis-title" className="min-w-0 space-y-4 md:space-y-6">
      <header>
        <h1 id="ulis-title" className="text-2xl font-semibold">Projet individualisé ULIS</h1>
        <p>{student.firstName} {student.lastName}</p>
        <p className="text-sm text-muted-foreground">Outil Avesnes-Valenciennes ASH · janvier 2018</p>
      </header>
      <div className="flex flex-wrap gap-2">
        <Button ref={openButton} className="max-md:w-full" type="button" disabled={busy} onClick={() => openInterview()}>Entretien guidé</Button>
        <Button ref={reviewButton} type="button" variant="outline" disabled={busy} onClick={() => {
          setMessage(''); setReviewTarget(undefined); setReview(true);
        }}>Relire avant export</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={download}>Exporter en Word</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => {
          if (dirty) setMessage('Enregistrez les modifications de la trame avant d’ouvrir la fiche historique.');
          else onLegacy();
        }}>Ouvrir la fiche historique</Button>
        <Button className="hidden md:inline-flex" type="button" disabled={!dirty || busy} onClick={save}>Enregistrer les modifications</Button>
      </div>
      <p id="ulis-form-status" role="status" aria-live="polite">{message}</p>
      {pageNumber === 1 && <PpiFollowUpPanel student={student} disabled={busy || dirty} draftRead={draftRead} onReloadDraft={reloadDraft}
        onResume={target => openInterview(undefined, target)} onObservation={openNextObservation} />}
      <nav aria-label="Pages du projet individualisé" className="flex min-w-0 flex-wrap items-center gap-2 max-md:overflow-clip">
        <label htmlFor="ulis-page" className="text-sm font-medium">Page du modèle</label>
        <select id="ulis-page" value={pageNumber} onChange={e => setPageNumber(Number(e.target.value))}
          className="min-h-11 w-full min-w-0 max-w-full rounded-md border bg-background px-2 text-base md:w-auto md:text-sm">
          {ulisPages.map(p => <option key={p.page} value={p.page}>{p.page}. {p.title}</option>)}
        </select>
      </nav>
      <h2 ref={pageHeading} tabIndex={-1} className="scroll-mt-20 text-xl font-semibold">Page {pageNumber} · {page.title}</h2>
      {pageNumber === 1 && <p>Photo · emplacement réservé dans le document Word.</p>}
      {getUlisTables(page, student, count).map((table, index) => (
        <div key={index} role="region" aria-label={table.title} tabIndex={0}
          className="min-w-0 rounded-lg border focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring md:overflow-x-auto">
          <table role="table" className="ulis-table w-full border-collapse text-sm">
            <caption className="p-3 text-left text-base font-semibold">{table.title}</caption>
            <thead role="rowgroup"><tr role="row">{table.columns.map((col, i) => <th key={i} scope="col" role="columnheader" className="border bg-muted p-2 text-left">{col}</th>)}</tr></thead>
            <tbody role="rowgroup">{table.rows.map((row, i) => (
              <tr role="row" key={i}>
                <th scope="row" role="rowheader" className="border p-2 text-left md:min-w-32">
                  {row.label}
                  {table.supplementary && (row.cells.some(cell => !readUlisCell(student, cell).trim())
                    || diagnosticPositionPending(readUlisCell(student, row.cells[0]))) &&
                    <Button type="button" size="sm" variant="link" className="block h-auto px-0 py-1 text-left"
                      aria-label={'Entretien guidé · ' + row.label} disabled={busy} onClick={() => openInterview(row.cells[0].key)}>
                      Entretien guidé
                    </Button>}
                </th>
                {row.cells.map((cell, j) => {
                  const initial = readUlisCell(student, cell);
                  const value = changes[cell.key] ?? initial;
                  const label = `${table.title} · ${row.label} · ${table.columns[j + 1]}`;
                  const common = { id: cell.key, disabled: busy, value, 'aria-label': label,
                    'aria-invalid': invalidDateKey === cell.key,
                    'aria-describedby': invalidDateKey === cell.key ? 'ulis-form-status' : undefined,
                    className: 'min-h-11 w-full min-w-0 rounded border bg-background p-2 text-base md:min-w-36 md:text-sm' };
                  return <td role="cell" key={cell.key} className="border p-2 align-top">
                    <label htmlFor={cell.key} className="mb-1 block text-sm text-muted-foreground md:sr-only">
                      {table.columns[j + 1]}
                    </label>
                    {isUlisDateKey(cell.key) ? <input {...common} placeholder="JJ/MM/AAAA" onChange={e => edit(cell.key, e.target.value, initial)} />
                    : cell.options ? <select {...common} onChange={e => edit(cell.key, e.target.value, initial)}>
                      <option value="">Non renseigné</option>
                      {value && !cell.options.includes(value) && <option value={value}>{value}</option>}
                      {cell.options.map(option => <option key={option} value={option}>{option}</option>)}
                    </select> : <textarea {...common} rows={2} onChange={e => edit(cell.key, e.target.value, initial)} />}
                  </td>;
                })}
              </tr>
            ))}</tbody>
          </table>
        </div>
      ))}
      {pageNumber === 7 && <Button type="button" variant="outline" onClick={() => setExtraRevisions(n => n + 1)}>Ajouter une révision</Button>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={pageNumber === 1} onClick={() => setPageNumber(n => n - 1)}>Page précédente</Button>
        <Button type="button" variant="outline" disabled={pageNumber === ulisPages.length} onClick={() => setPageNumber(n => n + 1)}>Page suivante</Button>
      </div>
      {dirty && <div className="sticky bottom-0 z-10 rounded-t-lg border bg-background/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <Button className="w-full" type="button" disabled={busy} onClick={save}>Enregistrer les modifications</Button>
      </div>}
    </section>
  );
}
