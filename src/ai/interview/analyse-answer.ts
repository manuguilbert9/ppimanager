'use server';

import { interviewInput, requestBody, parseCoachResponse, type CoachReply, type InterviewInput } from './coach';
import { requestInterview } from './request-interview';

type Analysis = { reply: CoachReply } | { error: string };

export async function analyseAnswer(input: InterviewInput, token: string): Promise<Analysis> {
  const validated = interviewInput.safeParse(input);
  if (!validated.success) return { error: 'Les éléments à analyser ne sont pas valides. Vérifiez la réponse ou les observations reprises.' };
  const result = await requestInterview(token, model => requestBody(model, validated.data));
  if ('error' in result) return result;
  try {
    return { reply: parseCoachResponse(result.payload, validated.data) };
  } catch {
    return { error: 'L’assistant n’a pas produit de réponse exploitable. Votre réponse est conservée.' };
  }
}
