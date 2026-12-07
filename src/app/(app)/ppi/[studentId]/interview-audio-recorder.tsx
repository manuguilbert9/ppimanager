'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { auth } from '@/lib/firebase';
import { transcribeInterviewAudio } from '@/ai/interview/transcribe';
import { audioExtension, DICTATION_SECONDS, MAX_DICTATION_BYTES } from '@/lib/interview-audio';

type RecordingPhase = 'idle' | 'permission' | 'recording' | 'stopping' | 'transcribing';

export function InterviewAudioRecorder({ append, setActive, disabled, onKeyboard }: {
  append: (value: string) => void; setActive: (active: boolean) => void; disabled: boolean; onKeyboard: () => void;
}) {
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<RecordingPhase>('idle');
  const [clip, setClip] = useState<{ audio: Blob; transcribed: boolean } | null>(null);
  const [clipUrl, setClipUrl] = useState('');
  const [feedback, setFeedback] = useState('');
  const recorder = useRef<MediaRecorder | null>(null);
  const microphone = useRef<MediaStream | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout>>();
  const mounted = useRef(false);
  const attempt = useRef(0);
  const excerpt = clip?.audio;

  function releaseMicrophone() {
    clearTimeout(stopTimer.current);
    microphone.current?.getTracks().forEach(track => track.stop());
    microphone.current = null;
  }

  function releaseCapture() {
    const capture = recorder.current;
    recorder.current = null;
    if (capture) {
      capture.onstop = capture.onerror = capture.ondataavailable = null;
      try { if (capture.state === 'recording') capture.stop(); }
      catch { /* Le navigateur a déjà arrêté cette session. */ }
    }
    releaseMicrophone();
  }

  useEffect(() => {
    mounted.current = true;
    setAvailable(typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia);
    return () => {
      mounted.current = false;
      attempt.current++;
      releaseCapture();
    };
  }, []);

  useEffect(() => {
    if (!excerpt) {
      setClipUrl('');
      return;
    }
    const url = URL.createObjectURL(excerpt);
    setClipUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [excerpt]);

  function stop() {
    const active = recorder.current;
    if (active?.state !== 'recording') return;
    setPhase('stopping');
    try { active.stop(); }
    catch {
      releaseCapture();
      setPhase('idle');
      setActive(false);
      setFeedback('Le navigateur n’a pas finalisé l’extrait. Le texte déjà saisi reste modifiable.');
    }
  }

  function cancelCapture() {
    attempt.current++;
    releaseCapture();
    setPhase('idle');
    setActive(false);
    setFeedback('Enregistrement annulé.');
    onKeyboard();
  }

  async function record() {
    const requested = ++attempt.current;
    setFeedback('');
    setPhase('permission');
    setActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current || requested !== attempt.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      microphone.current = stream;
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
        .find(type => MediaRecorder.isTypeSupported(type));
      const capture = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 48000 });
      const chunks: Blob[] = [];
      capture.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      capture.onstop = () => {
        if (recorder.current !== capture) return;
        releaseMicrophone();
        recorder.current = null;
        const audio = new Blob(chunks, { type: capture.mimeType || chunks[0]?.type });
        if (!audio.size || audio.size > MAX_DICTATION_BYTES || !audioExtension(audio.type)) {
          setFeedback('Cet extrait est vide ou incompatible. Essayez un enregistrement plus court.');
          setActive(false);
        } else setClip({ audio, transcribed: false });
        setPhase('idle');
      };
      capture.onerror = () => {
        if (recorder.current !== capture) return;
        releaseCapture();
        setFeedback('L’enregistrement a été interrompu. Réessayez ou utilisez le clavier.');
        setPhase('idle');
        setActive(false);
      };
      recorder.current = capture;
      capture.start();
      setPhase('recording');
      stopTimer.current = setTimeout(stop, DICTATION_SECONDS * 1000);
    } catch (issue) {
      if (!mounted.current || requested !== attempt.current) return;
      releaseCapture();
      setActive(false);
      setPhase('idle');
      setFeedback(issue instanceof DOMException && issue.name === 'NotAllowedError'
        ? 'Autorisez le microphone dans le navigateur ou utilisez le clavier.'
        : 'Le microphone n’est pas disponible pour l’enregistrement.');
    }
  }

  async function transcribe() {
    if (!clip || clip.transcribed) return;
    setFeedback('');
    setPhase('transcribing');
    setActive(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Session expirée.');
      const form = new FormData();
      form.set('audio', clip.audio, 'dictation.' + audioExtension(clip.audio.type));
      const result = await transcribeInterviewAudio(form, token);
      if (!mounted.current) return;
      if ('error' in result) {
        setFeedback(result.error);
        return;
      }
      append(result.text);
      setClip({ ...clip, transcribed: true });
      setFeedback('Transcription ajoutée. Relisez-la dans le champ de réponse.');
    } catch { if (mounted.current) setFeedback('Impossible de transcrire cet extrait. Vous pouvez réessayer.'); }
    finally {
      if (mounted.current) {
        setPhase('idle');
        setActive(false);
      }
    }
  }

  if (!available) return null;
  const keepOpen = phase !== 'idle' || !!clip;
  return <details open={open || keepOpen} className="space-y-2 rounded-md border p-3 text-sm">
    <summary className="cursor-pointer" onClick={event => {
      event.preventDefault();
      if (!keepOpen) setOpen(value => !value);
    }}>Enregistrer un extrait pour le transcrire</summary>
    <p className="text-muted-foreground">Enregistrez jusqu’à {DICTATION_SECONDS} secondes. Le son est envoyé à OpenAI lorsque vous choisissez de le transcrire. Dictez vos observations en désignant les personnes par leur rôle.</p>
    {phase === 'idle' && clip && clipUrl && <audio className="max-w-full" controls preload="metadata"
      aria-label={clip.transcribed ? 'Réécouter l’extrait transcrit' : 'Écouter l’extrait avant envoi'} src={clipUrl} />}
    <div className="flex flex-wrap gap-2">
      {phase === 'idle' && !clip && <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={record}>Enregistrer un extrait</Button>}
      {phase === 'recording' && <Button type="button" size="sm" variant="outline" onClick={stop}>Arrêter l’enregistrement</Button>}
      {(phase === 'permission' || phase === 'stopping') && <Button type="button" size="sm" variant="outline" onClick={cancelCapture}>
        {phase === 'permission' ? 'Annuler la demande de micro' : 'Annuler l’enregistrement'}
      </Button>}
      {phase === 'idle' && clip && <>
        {!clip.transcribed && <Button type="button" size="sm" disabled={disabled} onClick={transcribe}>Transcrire avec OpenAI</Button>}
        <Button type="button" size="sm" variant="ghost" onClick={() => {
          setClip(null); setActive(false); setFeedback(clip.transcribed ? 'Extrait supprimé. Le texte reste modifiable.' : '');
        }}>
          Supprimer l’extrait
        </Button>
      </>}
      {phase === 'idle' && feedback && <Button type="button" size="sm" variant="link" disabled={disabled} onClick={onKeyboard}>
        Reprendre la saisie
      </Button>}
    </div>
    <p role="status">{phase === 'recording' ? 'Microphone actif…' : phase === 'permission' ? 'Permission du microphone…'
      : phase === 'stopping' ? 'Préparation de l’extrait…' : phase === 'transcribing' ? 'Transcription en cours…' : feedback}</p>
  </details>;
}
