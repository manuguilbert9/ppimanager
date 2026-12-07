'use server';

import { z } from 'zod';
import { verifiedUid } from '@/lib/firebase-admin';
import { audioExtension, MAX_DICTATION_BYTES } from '@/lib/interview-audio';
import { isOpenAISpendLimit } from './openai-quota';

const transcript = z.object({ text: z.string().trim().min(1).max(10000) });

export async function transcribeInterviewAudio(recording: FormData, token: string): Promise<{ text: string } | { error: string }> {
  if (process.env.NEXT_PUBLIC_PPI_EMULATORS === '1') return { error: 'Le mode de revue locale utilise uniquement la dictée sur l’appareil.' };
  const key = process.env.OPENAI_API_KEY;
  if (!key) return { error: 'La transcription OpenAI doit être configurée sur le serveur.' };
  try { await verifiedUid(token); }
  catch { return { error: 'Votre session a expiré. Reconnectez-vous pour transcrire cet extrait.' }; }

  if (!(recording instanceof FormData)) return { error: 'Enregistrement invalide.' };
  const audio = recording.get('audio');
  if (typeof audio !== 'object' || !audio?.size || audio.size > MAX_DICTATION_BYTES) {
    return { error: 'L’enregistrement est vide ou trop volumineux. Essayez un extrait plus court.' };
  }
  const extension = audioExtension(audio.type);
  if (!extension) return { error: 'Le format audio de ce navigateur n’est pas reconnu.' };

  const body = new FormData();
  body.set('file', audio, 'dictation.' + extension);
  body.set('model', 'gpt-transcribe');
  body.append('languages[]', 'fr');
  try {
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(45000),
      headers: { Authorization: 'Bearer ' + key },
      body,
    });
    if (response.status === 429) return { error: await isOpenAISpendLimit(response)
      ? 'Le quota OpenAI du projet est épuisé. Vous pouvez écouter l’extrait et compléter votre saisie.'
      : 'Le service de transcription reçoit trop de requêtes. Vous pouvez réessayer dans un instant.' };
    if (!response.ok) return { error: 'Le service de transcription n’a pas accepté l’extrait.' };
    const result = transcript.safeParse(await response.json());
    if (!result.success) return { error: 'Aucun texte exploitable n’a été transcrit. Essayez un nouvel extrait.' };
    return result.data;
  } catch {
    return { error: 'La transcription a échoué. L’extrait reste disponible dans cette fenêtre.' };
  }
}
