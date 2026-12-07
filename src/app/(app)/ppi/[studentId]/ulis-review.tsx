'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { annualReviewSteps, diagnosticStep, interviewDomains, isStepFilled, observationSteps, planSteps, priorityPerspectiveSteps, projectLines, revisionDateStep, rowSteps, stepSummary, type InterviewStep } from '@/lib/ppi-interview';
import { readDiagnosticPreparation } from '@/lib/diagnostic-observation-preparation';
import { pendingClassroomReview } from '@/lib/interview-transfer';
import { diagnosticObservationStatus, diagnosticSections } from '@/lib/ppi-diagnostic-criteria';
import type { InterviewResumeTarget } from '@/lib/interview-draft-path';
import type { InterviewDraftRead } from '@/lib/interview-draft-repository';
import type { NextObservation } from '@/lib/ppi-next-observations';
import { PpiFollowUpPanel } from './ppi-follow-up-panel';
import { getUlisTables, readUlisCell, revisionNumbers, ulisPages } from '@/lib/ulis-template';
import { InterviewPlanReview } from './interview-plan-review';
import type { PlanRevision } from '@/lib/interview-plan-revision';
import type { PriorityFollowUp, SavePriorityFollowUp } from '@/lib/priority-follow-up';
import { PriorityFollowUpEditor } from './priority-follow-up-editor';
import { InterviewNextRevision } from './interview-next-revision';
import type { CreatedUlisRevision, PrepareUlisRevision } from '@/lib/ulis-revision';
import type { Student } from '@/types';

interface ReviewProps {
  student: Student;
  busy: boolean;
  dirty: boolean;
  message: string;
  draftRead: InterviewDraftRead;
  onReloadDraft: () => void;
  reviewTarget?: string;
  onEdit: (key: string) => void;
  onInterview: (key?: string) => void;
  onAnnualReview: () => void;
  onClassroomEvaluation: (key: string) => void;
  onResume: (target: InterviewResumeTarget) => void;
  onObservation: (observation: NextObservation) => void;
  onPage: (pageNumber: number) => void;
  onExport: () => void;
  onSave: () => void;
  onSaveCorrection: (changes: Record<string, string>, expected: Record<string, string>) => Promise<void>;
  onRefine: (key: string, revision: PlanRevision) => void;
  onSaveFollowUp: SavePriorityFollowUp;
  onRecordFollowUp: (line: string, preparation: PriorityFollowUp) => void;
  onCreateRevision: (input: PrepareUlisRevision) => Promise<CreatedUlisRevision>;
  onClose: () => void;
}

function diagnosticReview(student: Student, step: InterviewStep) {
  if (!step.criterion || !step.positionCell) return undefined;
  const position = readUlisCell(student, step.positionCell);
  const observation = readUlisCell(student, step.cell);
  return {
    status: diagnosticObservationStatus(step.criterion, position, observation),
    preparation: readDiagnosticPreparation(student.ulisDiagnosticPreparations?.[step.criterion]),
  };
}

function ReviewFields({ student, steps, busy, onEdit, onInterview, onClassroomEvaluation }: Pick<ReviewProps, 'student' | 'busy' | 'onEdit' | 'onInterview'>
  & { steps: InterviewStep[]; onClassroomEvaluation?: () => void }) {
  return <dl className="divide-y">
    {steps.map(step => {
      const value = stepSummary(student, step);
      const filled = isStepFilled(student, step);
      const diagnostic = diagnosticReview(student, step);
      const missing = diagnostic?.status === 'positionMissing' ? 'Positionnement à préciser'
        : diagnostic?.status === 'traceMissing' ? 'Observation à compléter' : undefined;
      const editing = filled && !missing;
      const action = editing ? 'Modifier' : missing ? 'Compléter' : diagnostic?.status === 'pending' || diagnostic?.preparation
        ? 'Reprendre l’observation' : 'Renseigner';
      return <div key={step.cell.key} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-x-5">
        <dt className="font-medium">{step.label}</dt>
        <dd className="whitespace-pre-wrap text-sm text-muted-foreground sm:col-start-1">
          {value || (diagnostic?.preparation ? 'Observation à réaliser' : 'À renseigner')}
          {missing && <p className="mt-1">{missing}</p>}
          {diagnostic?.preparation && <p className="mt-1">Préparation du prochain essai enregistrée</p>}
        </dd>
        <dd className="flex flex-wrap gap-2 sm:col-start-2 sm:row-span-2 sm:row-start-1">
          <Button type="button" size="sm" variant="outline" aria-label={action + ' · ' + step.label} disabled={busy}
            onClick={() => editing ? onEdit(step.positionCell?.key ?? step.cell.key) : onInterview(step.cell.key)}>
            {action}
          </Button>
          {editing && (diagnostic?.status === 'pending' || diagnostic?.preparation) && <Button type="button" size="sm" variant="outline"
            aria-label={'Reprendre l’observation · ' + step.label} disabled={busy} onClick={() => onInterview(step.cell.key)}>
            Reprendre l’observation
          </Button>}
          {filled && step.planField === 'assessment' && onClassroomEvaluation &&
            <Button type="button" size="sm" variant="outline" className="h-auto whitespace-normal" disabled={busy} onClick={onClassroomEvaluation}>
              Consigner l’évaluation en classe
            </Button>}
        </dd>
      </div>;
    })}
  </dl>;
}

function TemplateReview({ student, busy, onEdit, onInterview, onPage }: Pick<ReviewProps, 'student' | 'busy' | 'onEdit' | 'onInterview' | 'onPage'>) {
  const [expandedPage, setExpandedPage] = useState<number>();
  return <details className="rounded-lg border bg-card p-4">
    <summary className="cursor-pointer font-medium">Toutes les pages de la trame</summary>
    <p className="mt-2 text-sm text-muted-foreground">Ouvrez les rubriques qui concernent le dossier de l’élève.</p>
    <ul className="mt-2 divide-y">
      {ulisPages.map(page => {
        const tables = getUlisTables(page, student);
        const cells = tables.flatMap(table => table.rows.flatMap(row => row.cells));
        const entered = cells.filter(cell => readUlisCell(student, cell).trim()).length;
        const open = expandedPage === page.page;
        const panel = 'ulis-review-page-' + page.page;
        return <li key={page.page} className="py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{page.title} <small className="block text-muted-foreground">{cells.length
              ? `${entered} sur ${cells.length} champs renseignés` : 'Page de présentation'}</small></span>
            <div className="flex flex-wrap gap-2">
              {!!cells.length && <Button type="button" size="sm" variant="outline" disabled={busy} aria-expanded={open}
                aria-controls={open ? panel : undefined} aria-label={(open ? 'Masquer les rubriques · ' : 'Voir les rubriques · ') + page.title}
                onClick={() => setExpandedPage(open ? undefined : page.page)}>{open ? 'Masquer les rubriques' : 'Voir les rubriques'}</Button>}
              <Button type="button" size="sm" variant="ghost" aria-label={'Ouvrir · ' + page.title} disabled={busy}
                onClick={() => onPage(page.page)}>Ouvrir la page</Button>
            </div>
          </div>
          {open && <div id={panel} className="mt-2 space-y-3 rounded border p-3">
            {tables.map((table, tableIndex) => <section key={tableIndex} aria-label={table.title}>
              <h3 className="font-medium">{table.title}</h3>
              <ReviewFields student={student} busy={busy} onEdit={onEdit} onInterview={onInterview}
                steps={table.rows.flatMap((_, index) => rowSteps(page.page, table, index))} />
            </section>)}
          </div>}
        </li>;
      })}
    </ul>
  </details>;
}

export function UlisReview({ student, busy, dirty, message, draftRead, onReloadDraft, reviewTarget, onEdit, onInterview, onAnnualReview, onClassroomEvaluation,
  onResume, onObservation, onPage, onExport, onSave, onSaveCorrection, onRefine, onSaveFollowUp, onRecordFollowUp, onCreateRevision, onClose }: ReviewProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [lineToReview, setLineToReview] = useState<string>();
  useEffect(() => { if (!reviewTarget) heading.current?.focus(); }, [reviewTarget]);
  const domains = interviewDomains.filter(domain => [domain.success, domain.difficulty].some(cell => readUlisCell(student, cell).trim()));
  const otherDomains = interviewDomains.filter(domain => !domains.includes(domain));
  const lines = projectLines(student);
  const revisions = revisionNumbers(student).reverse();
  const annualSteps = annualReviewSteps();
  const annualEntered = annualSteps.filter(step => readUlisCell(student, step.cell).trim()).length;
  const fieldProps = { student, busy, onEdit, onInterview };

  return <section aria-labelledby="ulis-review-title" className="mx-auto max-w-3xl space-y-5 [overflow-wrap:anywhere]">
    <header>
      <p className="text-sm text-muted-foreground">{student.firstName} {student.lastName}</p>
      <h1 id="ulis-review-title" ref={heading} tabIndex={-1} className="text-2xl font-semibold">Relecture du PPI</h1>
      <p className="mt-1 text-sm text-muted-foreground">Vérifiez les observations, les actions prévues et les éléments du bilan avant l’export.</p>
    </header>
    <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={busy} onClick={onExport}>Exporter en Word</Button>
      {dirty && <Button type="button" variant="outline" disabled={busy} onClick={onSave}>Enregistrer les modifications</Button>}
      <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Revenir à la trame ULIS</Button>
    </div>
    {message && <p role="status">{message}</p>}
    <PpiFollowUpPanel student={student} disabled={busy || dirty} draftRead={draftRead} onReloadDraft={onReloadDraft} onResume={onResume}
      onObservation={onObservation} />

    <section aria-labelledby="ulis-review-observations" className="space-y-2 rounded-lg border bg-card p-4">
      <h2 id="ulis-review-observations" className="text-lg font-semibold">Observations diagnostiques</h2>
      {domains.length ? domains.map(domain => <details key={domain.title} open={domains.length === 1}>
        <summary className="cursor-pointer py-1 font-medium">{domain.title}</summary>
        <ReviewFields {...fieldProps} steps={observationSteps(domain)} />
      </details>) : <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Aucun domaine d’observation renseigné.</p>
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => onInterview()}>Observer un domaine</Button>
      </div>}
      {!!otherDomains.length && <details className="border-t pt-2">
        <summary className="cursor-pointer py-1 font-medium">Autres domaines d’observation</summary>
        {otherDomains.map(domain => <details key={domain.title} className="pl-2">
          <summary className="cursor-pointer py-1">{domain.title}</summary>
          <ReviewFields {...fieldProps} steps={observationSteps(domain)} />
        </details>)}
      </details>}
      {diagnosticSections.map(section => {
        const steps = section.ids.map(diagnosticStep);
        const diagnostics = steps.map(step => diagnosticReview(student, step));
        const documented = diagnostics.filter(item => item?.status === 'documented').length;
        const untouched = diagnostics.filter(item => item?.status === 'empty' && !item.preparation).length;
        const pending = steps.length - documented - untouched;
        return <details key={section.domain} className="border-t pt-2">
          <summary className="cursor-pointer py-1 font-medium">
            {section.title}
            <small className="block font-normal text-muted-foreground">
              Critères documentés · {documented}/{steps.length}
              {pending > 0 && ` · ${pending} à compléter`}
            </small>
          </summary>
          <ReviewFields {...fieldProps} steps={steps} />
        </details>;
      })}
    </section>

    <section aria-labelledby="ulis-review-plans" className="space-y-2 rounded-lg border bg-card p-4">
      <h2 id="ulis-review-plans" className="text-lg font-semibold">Priorités pédagogiques</h2>
      {revisions.map((revision, index) => {
        const planned = lines.filter(line => line.revision === revision && (line.occupied || line.inProgress));
        const date = readUlisCell(student, { key: `revision${revision}_date` });
        return <details key={revision} open={index === 0 || planned.some(line => line.cells[0].key === reviewTarget)} className="rounded border p-3">
          <summary className="cursor-pointer font-medium">Révision {revision}{date ? ' · ' + date : ''}</summary>
          <ReviewFields {...fieldProps} steps={[revisionDateStep({ key: `revision${revision}_date` })]} />
          {planned.length ? planned.map((line, position) => {
            const key = line.cells[0].key;
            const steps = planSteps(line.cells);
            const sourceDomain = interviewDomains.find(domain => domain.title === line.domain);
              const hasReview = line.reviewed && pendingClassroomReview(readUlisCell(student, line.cells[5])) === undefined;
            return <details key={key} open={position === 0 || key === reviewTarget} className="border-t py-2">
              <summary className="cursor-pointer font-medium">{line.title}{line.need ? ' · ' + line.need : ''}</summary>
              {line.origin?.rationale && <div className="mt-2 text-sm">
                <p className="font-medium">Motif de la révision</p>
                <p className="whitespace-pre-wrap">{line.origin.rationale}</p>
              </div>}
              <ReviewFields {...fieldProps} steps={[...priorityPerspectiveSteps(key), ...steps]}
                onClassroomEvaluation={hasReview ? undefined : () => onClassroomEvaluation(line.cells[5].key)} />
              {hasReview && <PriorityFollowUpEditor student={student} line={key} disabled={busy || dirty}
                onSave={onSaveFollowUp} onRecord={onRecordFollowUp} focusPreparation={key === reviewTarget} />}
              {hasReview && <InterviewNextRevision student={student} latest={revisions[0]} disabled={busy || dirty}
                source={{ key, review: readUlisCell(student, line.cells[5]), need: line.need, domain: line.domain,
                  objective: readUlisCell(student, line.cells[1]), assessment: readUlisCell(student, line.cells[4]),
                }} onCreate={onCreateRevision} onStart={() => onInterview()} />}
              {line.planned && <Button type="button" size="sm" variant="outline" aria-expanded={lineToReview === key}
                aria-label={'Relire la cohérence · ' + line.title} disabled={busy || dirty}
                onClick={() => setLineToReview(current => current === key ? undefined : key)}>
                {lineToReview === key ? 'Masquer la relecture' : 'Relire la cohérence de cette priorité'}
              </Button>}
              {lineToReview === key && <div className="mt-2">
                <InterviewPlanReview key={key} student={student}
                  steps={[...(sourceDomain ? observationSteps(sourceDomain) : []), ...steps]} onSave={onSaveCorrection} onRefine={onRefine} />
              </div>}
            </details>;
          }) : <div className="space-y-2 pt-2">
            <p className="text-sm text-muted-foreground">Aucune priorité renseignée dans cette révision.</p>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => onPage(7)}>Ouvrir le plan individualisé</Button>
          </div>}
        </details>;
      })}
    </section>

    <section aria-labelledby="ulis-review-annual" className="rounded-lg border bg-card p-4">
      <h2 id="ulis-review-annual" className="text-lg font-semibold">Bilan annuel</h2>
      <Button type="button" size="sm" variant="outline" className="mt-2" disabled={busy || dirty} onClick={onAnnualReview}>
        Préparer le bilan annuel
      </Button>
      <details className="mt-2">
        <summary className="cursor-pointer">{annualEntered} sur {annualSteps.length} rubriques renseignées</summary>
        <ReviewFields {...fieldProps} steps={annualSteps} />
      </details>
    </section>

    <TemplateReview {...fieldProps} onPage={onPage} />
  </section>;
}
