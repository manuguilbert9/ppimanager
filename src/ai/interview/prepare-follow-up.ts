'use server';

import { followUpAnalysisSchema, type FollowUpAnalysis, type FollowUpSuggestion } from '@/lib/priority-follow-up';
import { followUpRequestBody, parseFollowUpResponse } from './coach';
import { requestInterview } from './request-interview';

export async function prepareFollowUp(input: FollowUpAnalysis, token: string): Promise<{ suggestion: FollowUpSuggestion } | { error: string }> {
  const validated = followUpAnalysisSchema.safeParse(input);
  if (!validated.success) return { error: 'Le bilan transmis ne permet pas de préparer l’observation.' };
  const result = await requestInterview(token, model => followUpRequestBody(model, validated.data));
  if ('error' in result) return result;
  try { return { suggestion: parseFollowUpResponse(result.payload) }; }
  catch { return { error: 'La préparation proposée est incomplète. Vous pouvez renseigner les champs ou réessayer.' }; }
}
