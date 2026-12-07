'use server';

import type { ExtractedData } from '@/types/schemas';
import { historicalImportRequestBody, historicalImportSchema, parseHistoricalImport, type HistoricalImport } from '@/ai/interview/historical-import';
import { requestInterview } from '@/ai/interview/request-interview';

export async function extractDataFromText(input: HistoricalImport, token: string): Promise<{ data: ExtractedData } | { error: string }> {
  const parsed = historicalImportSchema.safeParse(input);
  if (!parsed.success) return { error: 'Indiquez le texte à analyser.' };
  const { data } = parsed;
  const response = await requestInterview(token, model => historicalImportRequestBody(model, data));
  if ('error' in response) return response;
  try { return { data: parseHistoricalImport(response.payload, data.includeIdentity) }; }
  catch { return { error: 'L’analyse n’a pas donné de résultat exploitable. Le texte reste disponible.' }; }
}
