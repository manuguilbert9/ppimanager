import { z } from 'zod';
import type { DiagnosticCriterionId } from './ppi-diagnostic-criteria';

export const readingTrialModes = ['Texte lu par l’élève', 'Texte lu par l’adulte'] as const;

export const diagnosticTrialFields = {
  task: { label: 'Situation ou consigne', limit: 600, hint: 'Précisez le support, le matériel ou la tâche.' },
  support: { label: 'Aide utilisée', limit: 600, hint: 'Indiquez qui intervient, à quel moment, ou si aucune aide n’est donnée.' },
  observation: { label: 'Ce que l’élève fait ou dit', limit: 1600, hint: 'Relevez le geste ou les mots exacts et le rôle de la personne qui rapporte le fait, le cas échéant.' },
} as const;

const trialDraft = z.object({
  task: z.string().max(diagnosticTrialFields.task.limit),
  support: z.string().max(diagnosticTrialFields.support.limit),
  observation: z.string().max(30000),
}).strict();
export const diagnosticTrialDraftsSchema = z.tuple([trialDraft, trialDraft]);
export const diagnosticTrialsSchema = diagnosticTrialDraftsSchema.refine(trials =>
  trials.every(trial => !!(trial.task.trim() && trial.observation.trim()) && trial.observation.trim().length <= diagnosticTrialFields.observation.limit),
);
export type DiagnosticTrialDrafts = z.infer<typeof diagnosticTrialDraftsSchema>;
export type DiagnosticTrial = DiagnosticTrialDrafts[number];

export function newDiagnosticTrials(): DiagnosticTrialDrafts {
  return [{ task: '', support: '', observation: '' }, { task: '', support: '', observation: '' }];
}

export function hasDiagnosticTrialNotes(trials: DiagnosticTrialDrafts) {
  return trials.some(trial => trial.task.trim() || trial.support.trim() || trial.observation.trim());
}

export function formatDiagnosticTrials(trials: DiagnosticTrialDrafts, criterion?: DiagnosticCriterionId) {
  return trials.map((trial, index) => [
    'Essai ' + (index + 1),
    ...(criterion === 'readingComprehension' ? ['Modalité · ' + readingTrialModes[index]] : []),
    'Situation · ' + trial.task.trim(),
    trial.support.trim() ? 'Aide · ' + trial.support.trim() : 'Aide non précisée.',
    'Observation · ' + trial.observation.trim(),
  ].join('\n')).join('\n\n');
}

export function diagnosticObservationExcerpt(text: string, limit: number) {
  if (text.length <= limit || !text.startsWith('Essai 1\n')) return text.slice(0, limit);
  const sections = text.split(/\n\n(?=Essai 2\n|Synthèse de la comparaison\n|Précisions\n)/u);
  if (sections.length < 2 || sections.length > 4 || limit < sections.length * 40) return text.slice(0, limit);
  let remaining = limit - (sections.length - 1) * 2;
  return sections.map((section, index) => {
    const budget = Math.floor(remaining / (sections.length - index));
    const excerpt = shortenDiagnosticSection(section, budget);
    remaining -= excerpt.length;
    return excerpt;
  }).join('\n\n');
}

function shortenDiagnosticSection(section: string, budget: number): string {
  if (section.length <= budget) return section;
  const observationLabel = '\nObservation · ';
  const observation = section.indexOf(observationLabel);
  if (!section.startsWith('Essai ') || observation < 0 || budget < 120) {
    return clipDiagnosticText(section, budget);
  }
  const context = section.slice(0, observation);
  const contextBudget = Math.floor(budget * 0.55) - observationLabel.length;
  const supportStart = context.lastIndexOf('\nAide ');
  let contextExcerpt = clipDiagnosticText(context, contextBudget);
  if (supportStart >= 0 && context.length > contextBudget) {
    const support = clipDiagnosticText(context.slice(supportStart + 1), Math.floor(contextBudget / 3));
    contextExcerpt = clipDiagnosticText(context.slice(0, supportStart), contextBudget - support.length - 1) + '\n' + support;
  }
  const action = section.slice(observation + observationLabel.length);
  const actionBudget = budget - contextExcerpt.length - observationLabel.length;
  return contextExcerpt + observationLabel + clipDiagnosticText(action, actionBudget);
}

function clipDiagnosticText(value: string, limit: number) {
  return value.length <= limit ? value : value.slice(0, limit - 1).trimEnd() + '…';
}
