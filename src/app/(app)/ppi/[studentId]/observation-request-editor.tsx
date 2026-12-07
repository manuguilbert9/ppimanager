import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { attributedObservation, observationReportLimit, observationReportRoles, observationRequestLimit, type ObservationRequestDraft, type ObservationReportRole } from '@/lib/interview-observation-request';

export function ObservationRequestEditor({ showMessage, suggestedMessage, value, disabled, onChange, onInsert }: {
  showMessage: boolean;
  suggestedMessage: string;
  value: ObservationRequestDraft;
  disabled: boolean;
  onChange: (value: ObservationRequestDraft) => void;
  onInsert: (text: string) => void;
}) {
  const [status, setStatus] = useState('');
  const messageField = useRef<HTMLTextAreaElement>(null);
  const message = value.message ?? suggestedMessage;
  const note = value.note?.trim() ?? '';

  async function copy() {
    onChange({ ...value, message });
    try {
      await navigator.clipboard.writeText(message);
      setStatus('Demande copiée.');
    } catch {
      messageField.current?.focus();
      messageField.current?.select();
      setStatus('Le texte est sélectionné. Vous pouvez le copier avec le clavier.');
    }
  }

  return <section id="observation-request-editor" aria-label={showMessage ? 'Demande d’observation' : 'Retour d’observation'}
    className="space-y-3 rounded border bg-muted/40 p-3">
    {showMessage && <div>
      <label htmlFor="observation-request-message" className="block font-medium">Message à transmettre</label>
      <Textarea id="observation-request-message" ref={messageField} rows={7} maxLength={observationRequestLimit}
        value={message} disabled={disabled} onChange={event => {
          onChange({ ...value, message: event.target.value });
          setStatus('');
        }} />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={disabled || !message.trim()}
          onClick={() => void copy()}>Copier la demande</Button>
        {value.message !== undefined && value.message !== suggestedMessage && <Button type="button" size="sm" variant="ghost"
          disabled={disabled} onClick={() => {
            const { message, ...rest } = value;
            onChange(rest);
            setStatus('');
          }}>Reprendre la proposition</Button>}
      </div>
    </div>}
    <div className={showMessage ? 'space-y-2 border-t pt-3' : 'space-y-2'}>
      <label htmlFor="observation-request-role" className="block font-medium">Qui a transmis l’observation ?</label>
      <select id="observation-request-role" value={value.role ?? ''} disabled={disabled} className="rounded border bg-background p-2 text-sm"
        onChange={event => {
          const { role, ...rest } = value;
          const selected = event.target.value as ObservationReportRole | '';
          onChange(selected ? { ...rest, role: selected } : rest);
          setStatus('');
        }}>
        <option value="">Choisir un rôle</option>
        {Object.entries(observationReportRoles).map(([role, label]) => <option key={role} value={role}>{label}</option>)}
      </select>
      <label htmlFor="observation-request-reply" className="block font-medium">Observation transmise</label>
      <Textarea id="observation-request-reply" rows={3} maxLength={observationReportLimit}
        value={value.note ?? ''} disabled={disabled} onChange={event => {
          onChange({ ...value, note: event.target.value });
          setStatus('');
        }} placeholder="La situation, ce que l’élève a fait ou dit et l’aide utilisée." />
      {note.length > observationReportLimit && <p role="status" className="text-sm">Raccourcissez l’observation avant de l’ajouter à votre réponse.</p>}
      <Button type="button" size="sm" variant="outline" disabled={disabled || !value.role || !note || note.length > observationReportLimit}
        onClick={() => {
          if (!value.role || !note || note.length > observationReportLimit) return;
          onInsert(attributedObservation(value.role, note));
          onChange({ ...value, note: '' });
          setStatus('Observation ajoutée à votre réponse.');
        }}>Ajouter à ma réponse</Button>
    </div>
    {status && <p role="status" className="text-sm">{status}</p>}
  </section>;
}
