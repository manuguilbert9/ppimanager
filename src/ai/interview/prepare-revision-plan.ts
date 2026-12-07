'use server';

import { revisionPlanAnalysisSchema, type RevisionPlanAnalysis, type RevisionPlanReply } from '@/lib/interview-revision-plan';
import { parseRevisionPlanReply, revisionPlanRequestBody } from './coach';
import { requestInterview } from './request-interview';

export async function prepareRevisionPlan(input: RevisionPlanAnalysis, token: string): Promise<{ reply: RevisionPlanReply } | { error: string }> {
  const source = revisionPlanAnalysisSchema.safeParse(input);
  if (!source.success) return { error: 'Les précisions de la révision doivent être révisées avant l’analyse.' };
  const result = await requestInterview(token, model => revisionPlanRequestBody(model, source.data));
  if ('error' in result) return result;
  try { return { reply: parseRevisionPlanReply(result.payload, source.data) }; }
  catch { return { error: 'La proposition n’a pas pu être répartie entre les rubriques disponibles.' }; }
}
