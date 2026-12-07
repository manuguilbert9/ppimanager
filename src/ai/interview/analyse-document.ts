'use server';

import { documentAnalysisInput, documentAnalysisRequest, parseDocumentAnalysis } from './document-analysis';
import { requestInterview } from './request-interview';

export async function analyseInterviewDocument(text: string, token: string) {
  const input = documentAnalysisInput.safeParse(text);
  if (!input.success) return { error: 'Le passage à analyser est vide ou trop long.' };
  const response = await requestInterview(token, model => documentAnalysisRequest(model, input.data));
  if ('error' in response) return response;
  try {
    return { findings: parseDocumentAnalysis(response.payload) };
  } catch {
    return { error: 'Les informations proposées pour ce passage sont incomplètes ou illisibles. Vous pouvez relancer l’analyse.' };
  }
}