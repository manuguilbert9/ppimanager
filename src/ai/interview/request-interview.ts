import 'server-only';

import { verifiedUid } from '@/lib/firebase-admin';
import { isOpenAISpendLimit } from './openai-quota';

export async function requestInterview(token: string, body: (model: string) => unknown): Promise<{ payload: unknown } | { error: string }> {
  if (process.env.NEXT_PUBLIC_PPI_EMULATORS === '1') {
    return { error: 'Le mode de revue locale utilise uniquement la saisie guidée.' };
  }
  const key = process.env.OPENAI_API_KEY;
  if (!key) return { error: 'L’assistant IA doit être configuré avec une clé OpenAI sur le serveur.' };
  try {
    await verifiedUid(token);
  } catch {
    return { error: 'Votre session a expiré. Reconnectez-vous pour utiliser l’assistant.' };
  }
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(60000),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body(process.env.PPI_INTERVIEW_MODEL || 'gpt-6.1-terra')),
    });
    if (response.status === 429) return { error: await isOpenAISpendLimit(response)
      ? 'Le quota OpenAI du projet est épuisé. Votre réponse reste disponible pour la saisie manuelle.'
      : 'OpenAI reçoit trop de requêtes. Vous pouvez réessayer dans un instant.' };
    if (response.status === 404) return { error: 'Le modèle configuré est introuvable ou inaccessible avec cette clé OpenAI.' };
    if (!response.ok) return { error: 'OpenAI n’a pas accepté la demande. Vérifiez le modèle et la clé configurés sur le serveur.' };
    return { payload: await response.json() };
  } catch {
    return { error: 'L’analyse n’a pas abouti. Votre réponse est disponible pour un nouvel essai.' };
  }
}
