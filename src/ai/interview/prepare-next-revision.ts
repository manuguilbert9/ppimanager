'use server';

import { nextRevisionAnalysisSchema, type NextRevisionAdvice, type NextRevisionAnalysis } from '@/lib/interview-next-revision';
import { nextRevisionRequestBody, parseNextRevisionAdvice } from './coach';
import { requestInterview } from './request-interview';

export async function prepareNextRevision(input: NextRevisionAnalysis, token: string): Promise<{ advice: NextRevisionAdvice } | { error: string }> {
  const source = nextRevisionAnalysisSchema.safeParse(input);
  if (!source.success) return { error: 'Le bilan transmis ne permet pas de préparer la prochaine compétence.' };
  const result = await requestInterview(token, model => nextRevisionRequestBody(model, source.data));
  if ('error' in result) return result;
  try { return { advice: parseNextRevisionAdvice(result.payload, source.data) }; }
  catch { return { error: 'La proposition n’a pas pu être vérifiée dans le bilan.' }; }
}
