'use server';

import type { ReviewSignal, ReviewSubmission } from '@/lib/interview-review';
import { parseResponseJson } from './coach';
import { groundedReviewSignals, reviewInput, reviewPlanRequestBody } from './review-plan';
import { requestInterview } from './request-interview';

export async function analysePlan(input: ReviewSubmission, token: string): Promise<{ signals: ReviewSignal[] } | { error: string }> {
  const validated = reviewInput.safeParse(input);
  if (!validated.success) return { error: 'Deux rubriques liées doivent être renseignées pour analyser le plan.' };
  const result = await requestInterview(token, model => reviewPlanRequestBody(model, validated.data));
  if ('error' in result) return result;
  try {
    return { signals: groundedReviewSignals(parseResponseJson(result.payload), validated.data) };
  } catch {
    return { error: 'La relecture n’a pas donné de résultat exploitable. Vous pouvez réessayer.' };
  }
}
