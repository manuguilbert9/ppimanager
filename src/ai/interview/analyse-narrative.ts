'use server';

import { diagnosticNarrativeInputSchema, type DiagnosticNarrativeInput, type NarrativeProposal } from '@/lib/interview-narrative';
import { diagnosticNarrativeRequestBody, parseDiagnosticNarrative, parseResponseJson } from './coach';
import { narrativeInput, narrativeRequestBody, groundedProposals, type NarrativeInput } from './narrative';
import { requestInterview } from './request-interview';

export async function analyseNarrative(input: NarrativeInput, token: string): Promise<{ proposals: NarrativeProposal[] } | { error: string }> {
  const validated = narrativeInput.safeParse(input);
  if (!validated.success) return { error: 'Vérifiez la longueur du récit avant de l’analyser.' };
  const result = await requestInterview(token, model => narrativeRequestBody(model, validated.data));
  if ('error' in result) return result;
  try {
    return { proposals: groundedProposals(parseResponseJson(result.payload), validated.data) };
  } catch {
    return { error: 'L’assistant n’a pas produit de propositions exploitables. Votre récit est conservé.' };
  }
}

export async function analyseDiagnosticNarrative(input: DiagnosticNarrativeInput, token: string): Promise<
  { proposals: ReturnType<typeof parseDiagnosticNarrative> } | { error: string }
> {
  const validated = diagnosticNarrativeInputSchema.safeParse(input);
  if (!validated.success) return { error: 'Vérifiez le récit et les critères à analyser.' };
  const result = await requestInterview(token, model => diagnosticNarrativeRequestBody(model, validated.data));
  if ('error' in result) return result;
  try {
    return { proposals: parseDiagnosticNarrative(result.payload, validated.data) };
  } catch {
    return { error: 'L’assistant n’a pas produit de propositions exploitables. Votre récit est conservé.' };
  }
}
