import { z } from 'zod';

export const perspectiveKinds = ['student', 'adults'] as const;
export type PerspectiveKind = typeof perspectiveKinds[number];

export const perspectiveQuestions = {
  student: {
    label: 'Point de vue de l’élève',
    question: 'Dans cette activité, qu’est-ce que l’élève dit ou montre de sa façon de faire ou de l’aide qui lui convient ?',
    guidance: 'Repartez d’une tâche, d’une production ou d’un choix concret. Vous pouvez lui demander comment il s’y prend, ou lui proposer de montrer une étape ou de choisir un support. Précisez s’il parle, montre, utilise un pictogramme ou indique son choix autrement.',
    example: 'Au moment de reprendre la recette, l’élève pointe la photo de l’étape à venir quand on lui demande de montrer ce qu’il préfère garder sous les yeux.',
  },
  adults: {
    label: 'Regards des adultes',
    question: 'Qu’est-ce qu’un adulte qui accompagne l’élève rapporte sur cette difficulté, cette réussite ou une aide utile ?',
    guidance: 'Indiquez le rôle de la personne, la tâche ou le lieu et ce qu’elle a vu ou entendu. Si plusieurs descriptions diffèrent, relevez les aides et les circonstances de chacune.',
    example: 'En classe, l’AESH rapporte que l’élève reprend la consigne après un rappel. À la maison, un parent observe qu’il suit les étapes d’une recette quand les images restent visibles.',
  },
} as const satisfies Record<PerspectiveKind, { label: string; question: string; guidance: string; example: string }>;

export const pupilExpressionModes = {
  speech: 'Parole',
  gesture: 'Geste, signe ou regard',
  image: 'Image ou pictogramme',
  written: 'Écrit ou outil de communication',
  other: 'Autre moyen d’expression',
} as const;
const expressionModes = Object.keys(pupilExpressionModes) as [keyof typeof pupilExpressionModes, ...(keyof typeof pupilExpressionModes)[]];
const expressionMode = z.enum(expressionModes).or(z.literal(''));
export const pupilExpressionFields = {
  task: { label: 'Situation précise', limit: 700 },
  prompt: { label: 'Question ou choix proposés', limit: 700 },
  response: { label: 'Ce que l’élève a dit, montré ou choisi', limit: 1800 },
  use: { label: 'Utilisation du support observée pendant la tâche', limit: 700 },
} as const;

export const pupilExpressionDraftSchema = z.object({
  task: z.string().max(pupilExpressionFields.task.limit),
  prompt: z.string().max(pupilExpressionFields.prompt.limit),
  mode: expressionMode,
  response: z.string().max(30000),
  use: z.string().max(pupilExpressionFields.use.limit),
}).strict();
export type PupilExpressionDraft = z.infer<typeof pupilExpressionDraftSchema>;

export const pupilExpressionSchema = pupilExpressionDraftSchema.extend({
  task: z.string().trim().min(1).max(pupilExpressionFields.task.limit),
  prompt: z.string().trim().max(pupilExpressionFields.prompt.limit),
  response: z.string().trim().min(1).max(pupilExpressionFields.response.limit),
  use: z.string().trim().max(pupilExpressionFields.use.limit),
});

export function newPupilExpression(): PupilExpressionDraft {
  return { task: '', prompt: '', mode: '', response: '', use: '' };
}

export function formatPupilExpression(expression: PupilExpressionDraft) {
  return [
    'Situation · ' + expression.task,
    expression.prompt && 'Question ou choix proposés · ' + expression.prompt,
    expression.mode && 'Mode d’expression · ' + pupilExpressionModes[expression.mode],
    'Ce que l’élève a dit, montré ou choisi · ' + expression.response,
    expression.use && 'Utilisation observée · ' + expression.use,
  ].filter(Boolean).join('\n');
}

export function pupilExpressionExcerpt(text: string, limit: number) {
  const segments = text.split(/\n(?=Question ou choix proposés · |Mode d’expression · |Ce que l’élève a dit, montré ou choisi · |Utilisation observée · |\nSynthèse du point de vue\n)/u);
  if (text.length <= limit || !text.startsWith('Situation · ') || segments.length < 2) return text.slice(0, limit);
  const details = segments.filter(segment => !segment.startsWith('\nSynthèse du point de vue\n'));
  const budget = Math.floor((limit - details.length + 1) / details.length);
  if (budget < 40) return text.slice(0, limit);
  return details.map(segment => segment.length <= budget ? segment : segment.slice(0, budget - 1).trimEnd() + '…').join('\n');
}
