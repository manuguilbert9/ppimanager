import { z } from 'zod';
import type { DiagnosticCriterionId } from './ppi-diagnostic-criteria';

export const diagnosticPreparationFieldLimit = 700;
const preparationField = z.string().trim().min(1).max(diagnosticPreparationFieldLimit);
export const diagnosticPreparationSchema = z.object({ task: preparationField, comparison: preparationField, record: preparationField }).strict();

export type DiagnosticPreparation = z.infer<typeof diagnosticPreparationSchema>;
export type DiagnosticPreparations = Partial<Record<DiagnosticCriterionId, DiagnosticPreparation>>;
export type SaveDiagnosticPreparation = (criterion: DiagnosticCriterionId, preparation: DiagnosticPreparation | null,
  expected?: DiagnosticPreparation) => Promise<void>;

export const diagnosticPreparationFields = {
  task: 'Tâche à proposer',
  comparison: 'Conditions à comparer',
  record: 'Ce qu’il faudra relever',
} as const;

export const diagnosticPreparationExamples: Record<DiagnosticCriterionId, DiagnosticPreparation> = {
  readingProfile: {
    task: 'Faire lire deux courtes phrases adaptées au niveau de l’élève et relever ce qui se passe sur les mots où il hésite ou se trompe.',
    comparison: 'Relever d’abord la lecture et les vérifications spontanées. Sur des mots comparables, observer ce qui change après un seul rappel à vérifier le mot écrit.',
    record: 'Noter le mot écrit, le mot lu, les indices utilisés si l’élève les montre ou les explique, puis la correction éventuelle. Distinguer ce qui se passe avant et après le rappel.',
  },
  readingComprehension: {
    task: 'Choisir deux courts textes de genre, de longueur et de difficulté proches. Poser des questions qui vérifient le même aspect, par exemple le lien entre un événement et sa cause.',
    comparison: 'Faire lire un texte à l’élève et lire l’autre à voix haute. Garder les aides habituelles, le mode de réponse et les conditions de retour au texte aussi comparables que possible. Éviter de donner la réponse entre les essais.',
    record: 'Pour les deux textes, noter ce que l’élève dit, désigne ou remet dans l’ordre, et s’il avait la possibilité de relire ou réécouter. Distinguer un indice trouvé seul d’un indice donné par l’adulte.',
  },
  countStableOrder: {
    task: 'Demander deux fois de dire la suite des mots-nombres dans une plage familière.',
    comparison: 'Garder le même point de départ. Relever les deux essais avant tout modèle ou rappel supplémentaire.',
    record: 'Transcrire les deux suites et comparer jusqu’où elles sont identiques. Indiquer les omissions constantes et les aides éventuelles.',
  },
  countOneToOne: {
    task: 'Demander de compter une petite collection d’objets dans la plage familière.',
    comparison: 'Sur deux petites collections comparables, garder la consigne et le nombre d’objets. Dans un essai, proposer de déplacer les objets déjà comptés.',
    record: 'Noter quels objets sont omis ou repris et à quel mot-nombre cela arrive. Indiquer le rôle de l’aide et qui a déplacé les objets.',
  },
  countCardinality: {
    task: 'Faire dénombrer une petite collection familière puis demander combien il y en a en tout.',
    comparison: 'Lors d’un autre essai dans la même plage, demander de préparer une quantité annoncée avec des objets disponibles en excès.',
    record: 'Noter comment l’élève désigne l’ensemble, le total annoncé, s’il recompte et à quel moment il s’arrête quand il prépare la quantité.',
  },
  countAbstraction: {
    task: 'Faire compter une collection d’objets identiques puis une collection de même taille mêlant deux sortes d’objets.',
    comparison: 'Garder la taille, la disposition et la formulation de la consigne. Faire varier le type des objets.',
    record: 'Indiquer les éléments que l’élève inclut ou laisse de côté et le total annoncé. Préciser s’il a fallu lui montrer un élément.',
  },
  countOrderIrrelevance: {
    task: 'Faire compter les mêmes objets en partant de deux points de départ différents.',
    comparison: 'Garder la collection, sa disposition et la consigne. Indiquer le nouveau point de départ au second essai.',
    record: 'Noter les parcours et les deux totaux. Relever comment l’élève vérifie son résultat et l’aide utilisée.',
  },
  oralInstructionWords: {
    task: 'Donner une consigne orale courte qui contient un verbe d’action à observer.',
    comparison: 'Garder la tâche, le matériel et le résultat attendu. Si nécessaire, remplacer le seul verbe d’action par une expression familière.',
    record: 'Écrire les deux formulations et relever l’action réalisée ou montrée dans chaque essai, ainsi que l’aide éventuelle.',
  },
  oralInstructionGoal: {
    task: 'Donner une consigne courte puis demander à l’élève ce qu’il doit obtenir en fin de tâche.',
    comparison: 'Proposer, si nécessaire, de montrer le résultat parmi plusieurs productions. Garder la même consigne et éviter de désigner la réponse attendue.',
    record: 'Relever ce que l’élève explique ou montre avant et après l’aide, et distinguer le résultat choisi du premier geste qu’il réalise.',
  },
  oralInstructionStart: {
    task: 'Donner une courte tâche dont l’élève a montré qu’il identifie le résultat attendu.',
    comparison: 'Relever son premier geste avec la consigne seule. Si besoin, proposer un seul indice de démarrage, en gardant la tâche et le matériel.',
    record: 'Noter le premier geste avant et après l’aide, l’indice proposé et ce qu’il permet effectivement de commencer.',
  },
  oralInstructionSequence: {
    task: 'Donner une consigne en deux étapes dans une activité familière.',
    comparison: 'Sur deux essais comparables, garder les actions et utiliser la même formulation orale. Dans un essai, laisser les deux étapes visibles.',
    record: 'Noter la première action, l’étape réalisée ou omise, l’usage de l’affichage et tout rappel supplémentaire.',
  },
};

export function readDiagnosticPreparation(raw: unknown) {
  return diagnosticPreparationSchema.safeParse(raw).data;
}

export function sameDiagnosticPreparation(first?: DiagnosticPreparation, second?: DiagnosticPreparation) {
  return first?.task === second?.task && first?.comparison === second?.comparison && first?.record === second?.record;
}
