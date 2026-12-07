'use server';

import { priorityComparisonSchema, type PriorityComparison, type PriorityComparisonReply } from '@/lib/interview-priority-comparison';
import { parsePriorityComparison, priorityComparisonRequestBody } from './coach';
import { requestInterview } from './request-interview';

export async function comparePriorities(input: PriorityComparison, token: string): Promise<{ reply: PriorityComparisonReply } | { error: string }> {
  const comparison = priorityComparisonSchema.safeParse(input);
  if (!comparison.success) return { error: 'Sélectionnez deux domaines accompagnés d’observations.' };
  const result = await requestInterview(token, model => priorityComparisonRequestBody(model, comparison.data));
  if ('error' in result) return result;
  try {
    return { reply: parsePriorityComparison(result.payload, comparison.data) };
  } catch {
    return { error: 'La comparaison de l’assistant n’a pas pu être vérifiée. Les observations restent visibles.' };
  }
}
