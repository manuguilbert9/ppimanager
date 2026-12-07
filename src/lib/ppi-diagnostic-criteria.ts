export const countingCriterionIds = ['countStableOrder', 'countOneToOne', 'countCardinality', 'countAbstraction', 'countOrderIrrelevance'] as const;
const oralInstructionCriterionIds = ['oralInstructionWords', 'oralInstructionGoal', 'oralInstructionStart', 'oralInstructionSequence'] as const;
export const diagnosticCriterionIds = ['readingProfile', 'readingComprehension', ...countingCriterionIds, ...oralInstructionCriterionIds] as const;
export type DiagnosticCriterionId = typeof diagnosticCriterionIds[number];

export const readingPriorityIds = ['readingProfile', 'readingComprehension'] as const;
export type ReadingPriority = typeof readingPriorityIds[number];
export const priorityCriterionIds = [...readingPriorityIds, ...countingCriterionIds] as const;
export type PriorityCriterion = typeof priorityCriterionIds[number];
export const readingPriorityLabels: Record<ReadingPriority, string> = {
  readingProfile: 'Identifier les mots',
  readingComprehension: 'Comprendre les textes',
};

export function isReadingPriority(value: unknown): value is ReadingPriority {
  return value === 'readingProfile' || value === 'readingComprehension';
}

export function isPriorityCriterion(value: unknown): value is PriorityCriterion {
  return priorityCriterionIds.some(criterion => criterion === value);
}

export function priorityCriterionDomain(criterion: PriorityCriterion) {
  return isReadingPriority(criterion) ? 'Lecture' : 'Nombres et calcul';
}

export function priorityCriterionLabel(criterion: PriorityCriterion) {
  return isReadingPriority(criterion) ? readingPriorityLabels[criterion] : diagnosticCriteria[criterion].label;
}

export function diagnosticPositionPending(position: string) {
  return ['À observer', 'Profil à préciser'].includes(position.trim());
}

interface DiagnosticIntervention {
  activity: string;
  indicator: string;
}

interface DiagnosticOption {
  position: string;
  cue: string;
  intervention?: DiagnosticIntervention;
}

const readingProfiles: DiagnosticOption[] = [
  { position: 'Code graphophonologique prédominant', cue: 'Déchiffre, parfois jusqu’à produire un non-mot, sans revenir au sens.',
    intervention: {
      activity: 'Utilisez une consigne courte au vocabulaire familier. Après lecture, demandez à l’élève d’imaginer le geste, puis de le montrer ou de l’exécuter.',
      indicator: 'Relevez si l’élève réalise ou explique l’action demandée et s’il revient à la phrase quand ce qu’il comprend ne lui convient pas.',
    } },
  { position: 'Sens et contexte prédominants', cue: 'Anticipe à partir de la phrase ou de l’image, sans vérifier les lettres du mot.',
    intervention: {
      activity: 'Dans une phrase qui suscite une anticipation, montrez comment revenir aux lettres et aux sons du mot pour vérifier l’hypothèse.',
      indicator: 'Sur des phrases nouvelles, observez si l’élève consulte le mot écrit, vérifie les lettres utiles et confirme ou corrige son anticipation.',
    } },
  { position: 'Reconnaissance lexicale prédominante', cue: 'Substitue un mot visuellement proche, même quand il ne convient pas à la phrase.',
    intervention: {
      activity: 'Comparez deux mots proches dans une phrase courte. Aidez l’élève à repérer les lettres ou syllabes qui les distinguent, puis à vérifier le sens.',
      indicator: 'Relevez si l’élève désigne la différence pertinente, lit le mot présent et vérifie qu’il convient à la phrase.',
    } },
  { position: 'Alternance entre code et sens', cue: 'Déchiffre certains mots et en devine d’autres, sans recouper les indices sur un même mot.',
    intervention: {
      activity: 'Sur un mot qui bloque, montrez comment garder le premier indice disponible et le confronter à un second, par exemple une syllabe et le sens de la phrase.',
      indicator: 'Relevez si l’élève peut montrer ou expliquer les deux indices utilisés pour vérifier le même mot.',
    } },
  { position: 'Déchiffrage du début et finale devinée', cue: 'S’appuie sur les premières lettres ou la première syllabe, puis dit un mot connu sans vérifier la suite ni le sens.',
    intervention: {
      activity: 'Proposez des mots qui ont le même début et des finales différentes. Montrez comment examiner la fin du mot puis relire la phrase.',
      indicator: 'Sur un mot nouveau, notez si l’élève examine les dernières lettres ou syllabes et si cette vérification change sa proposition.',
    } },
  { position: 'Code et contexte combinés avec peu de vérification', cue: 'Combine des indices écrits et le contexte, puis laisse passer une substitution plausible sans relire le mot.',
    intervention: {
      activity: 'Dans une courte lecture utile, modélisez une pause de vérification lorsqu’un mot plausible pourrait en remplacer un autre. Demandez à l’élève de montrer l’indice distinctif.',
      indicator: 'Relevez si l’élève vérifie le mot dans son intégralité et corrige une substitution plausible, spontanément ou après le rappel prévu.',
    } },
  { position: 'Stratégies articulées dans les tâches observées', cue: 'Recoupe le code et le sens et vérifie le mot avec les indices disponibles. Repère ajouté pour l’entretien.' },
  { position: 'Profil à préciser', cue: 'Les indices disponibles sont insuffisants ou les conduites varient selon les tâches. Repère ajouté pour l’entretien.' },
];

const observedPositions = [
  { position: 'Repéré dans cette situation', cue: 'Une réussite autonome a été observée dans la tâche décrite.' },
  { position: 'Partiel ou avec aide', cue: 'La conduite est inconstante ou réussit avec l’aide décrite.' },
  { position: 'Obstacle observé', cue: 'La tâche proposée permet d’observer une difficulté liée à ce principe.' },
  { position: 'À observer', cue: 'Les éléments disponibles ne permettent pas de situer ce principe.' },
];

const readingSource = {
  label: 'Nicole Van Grunderbeeck, Les élèves en difficulté d’apprentissage de la lecture, p. 3–4',
  url: 'https://sites.ac-nancy-metz.fr/ien57metz-nord/IMG/pdf/Difficultes_lecture_-_Vangrunderbeeck.pdf',
};
const comprehensionSource = {
  label: 'Conseil scientifique de l’éducation nationale · Apprendre à lire, du décodage à la compréhension',
  url: 'https://www.csen.education.gouv.fr/publications/synthese-apprendre-a-lire/',
};
const countingSource = {
  label: 'Gelman et Gallistel (1978) · Bilan scientifique du Cnesco, fig. 2',
  url: 'https://www.cnesco.fr/wp-content/uploads/2026/02/Bilan-de-la-recherche.pdf#page=12',
};
const oralLanguageSource = { label: 'Céline Ryckebusch, La compréhension orale, diapos 12–13' };
const instructionGoalSource = { label: 'Valérie Soavi, Référentiel d’aide à l’évaluation des potentialités et des besoins d’apprentissage, p. 23' };
const taskPlanningSource = { label: 'Céline Ryckebusch, Autonomie cognitive et apprentissages, diapos 6–8' };
const workingMemorySource = { label: 'C. Brasselet, Mémorisation, diapos 15 et 20' };

interface DiagnosticCriterion {
  label: string;
  question: string;
  guidance: string;
  example: string;
  options: DiagnosticOption[];
  source: { label: string; url?: string };
  intervention?: DiagnosticIntervention;
}

export const diagnosticCriteria: Record<DiagnosticCriterionId, DiagnosticCriterion> = {
  readingProfile: {
    label: 'Profil de lecteur',
    question: 'Dans un texte court, que fait l’élève quand il hésite ou se trompe sur un mot ?',
    guidance: 'Indiquez le mot écrit, ce que l’élève a dit et comment il s’y est pris avant toute aide. Relevez s’il relit, vérifie les lettres, s’appuie sur le sens ou se corrige. Si vous avez plusieurs exemples, comparez-les.',
    example: 'Dans « le chat dort sur le tapis », l’élève lit « le chat dort sur le coussin » en regardant l’image. À « la souris sort de son trou », il dit « la souris sort de sa maison ». Dans les deux cas, il poursuit sans regarder de nouveau le mot.',
    options: readingProfiles, source: readingSource,
  },
  readingComprehension: {
    label: 'Compréhension quand l’élève ou l’adulte lit',
    question: 'Que comprend l’élève quand il lit lui-même, puis quand un adulte lui lit un texte comparable ?',
    guidance: 'Gardez une question qui porte sur le même élément du sens et un mode de réponse comparable. Notez le texte, la réponse exacte ou le geste dans chaque condition et les aides utilisées. Une réponse peut être montrée, dite ou mimée.',
    example: 'Sur deux récits courts et nouveaux, l’enseignant propose de mettre trois images en ordre, sans indiquer les réponses. Après sa lecture, l’élève inverse les deux dernières images. Après la lecture de l’adulte, l’élève remet les trois images dans l’ordre.',
    options: [
      { position: 'Compréhension repérée dans les deux conditions', cue: 'Pour le point du texte observé, les deux réponses permettent de montrer ce que l’élève a compris.' },
      { position: 'Réponse plus précise quand l’adulte lit',
        cue: 'Sur un aspect comparable, la réponse montre mieux le sens après lecture de l’adulte. Préciser le geste et la condition.',
        intervention: {
          activity: 'Maintenez l’accès au sens avec une lecture de l’adulte pour les tâches de compréhension. Reprenez séparément les mots ou les groupes de mots qui arrêtent l’élève quand il lit.',
          indicator: 'Sur de courts textes comparables, relevez ce que l’élève restitue après chaque lecture avec les aides habituelles. Notez aussi où il s’arrête ou reprend quand il lit.',
        } },
      { position: 'Réponse plus précise quand l’élève lit',
        cue: 'Sur un aspect comparable, la réponse montre mieux le sens quand l’élève lit lui-même. Préciser la possibilité de revenir au texte.',
        intervention: {
          activity: 'Si l’élève revient au passage écrit, conservez cette possibilité. Dans un autre essai après lecture de l’adulte, proposez une réécoute du passage sans donner la réponse.',
          indicator: 'Relevez quel passage l’élève choisit de relire ou réécouter et ce qu’il parvient ensuite à expliquer ou montrer.',
        } },
      { position: 'Obstacle retrouvé dans les deux conditions', cue: 'Le même élément du sens reste difficile, y compris quand l’adulte lit le texte.',
        intervention: {
          activity: 'Choisissez le point de compréhension qui résiste dans les deux conditions, par exemple la cause d’une action. Montrez comment relier les deux indices correspondants du texte.',
          indicator: 'Sur un nouveau texte court, relevez les indices que l’élève montre et le lien qu’il établit, avec puis sans le rappel prévu lorsque la comparaison est possible.',
        } },
      { position: 'À observer', cue: 'Il manque une condition ou les deux situations renseignent des aspects différents du sens. Préciser ce qui reste à observer.' },
    ],
    source: comprehensionSource,
  },
  countStableOrder: {
    label: 'Ordre stable des mots-nombres',
    question: 'Quels mots-nombres l’élève dit-il lors de deux essais comparables ?',
    guidance: 'Notez les deux suites, jusqu’où elles restent identiques et l’aide éventuelle. Si une même omission revient à chaque essai, la suite peut être stable sur cette plage tout en restant non conventionnelle.',
    example: 'Deux fois, sans modèle, l’élève dit « un, deux, trois, cinq, six ». Le même ordre est observé, avec omission de « quatre ».',
    options: observedPositions, source: countingSource,
    intervention: {
      activity: 'Partez de la plage de nombres dont la suite est stable. Travaillez le passage où une omission ou une inversion apparaît, puis réutilisez-le dans un petit comptage.',
      indicator: 'Relevez la suite prononcée dans deux essais comparables et précisez jusqu’où l’ordre est stable et conventionnel.',
    },
  },
  countOneToOne: {
    label: 'Correspondance terme à terme',
    question: 'Comment l’élève associe-t-il les objets aux mots-nombres quand il compte ?',
    guidance: 'Observez ensemble le geste et la parole. Précisez le matériel, un objet sauté ou repris, deux mots pour un objet ou un mot sans objet, et l’effet d’une aide éventuelle.',
    example: 'Avec six jetons éparpillés, l’élève pointe un jeton deux fois. Quand il déplace chaque jeton compté dans une coupelle, il en associe un à chaque mot-nombre.',
    options: observedPositions, source: countingSource,
    intervention: {
      activity: 'Essayez un geste qui distingue les objets comptés de ceux qui restent, par exemple déplacer chaque objet au moment de dire son mot-nombre.',
      indicator: 'Sur une collection comparable, relevez les objets omis ou repris et l’aide qui permet d’associer un mot-nombre à chacun.',
    },
  },
  countCardinality: {
    label: 'Cardinalité',
    question: 'Après le comptage, que fait l’élève quand vous lui demandez combien il y en a en tout ?',
    guidance: 'Précisez la collection, ce que l’élève répond et s’il désigne l’ensemble, recompte ou doit être aidé. Une demande de donner exactement une quantité peut éclairer le sens du total.',
    example: 'L’élève compte cinq jetons, puis les montre tous en disant « cinq ». Quand on lui demande de donner cinq cubes, il s’arrête après le cinquième, sans aide.',
    options: observedPositions, source: countingSource,
    intervention: {
      activity: 'Après le comptage, demandez à l’élève de montrer l’ensemble quand il annonce le total. Essayez aussi de lui faire préparer une quantité demandée.',
      indicator: 'Notez comment l’élève donne le total pour l’ensemble ou s’arrête à la quantité demandée dans une nouvelle petite collection.',
    },
  },
  countAbstraction: {
    label: 'Abstraction',
    question: 'Comment l’élève compte-t-il une collection composée d’éléments différents ?',
    guidance: 'Proposez une collection mêlant plusieurs types d’objets et demandez le total. Décrivez quels éléments l’élève prend en compte, éventuellement en comparant avec une collection homogène de même taille.',
    example: 'L’élève compte trois cubes et deux boutons comme une seule collection et annonce cinq, sans invitation à regrouper les objets.',
    options: observedPositions, source: countingSource,
    intervention: {
      activity: 'Comparez une collection d’objets identiques et une collection mixte de même taille. Gardez une consigne explicite sur ce qui constitue l’ensemble.',
      indicator: 'Relevez quels objets l’élève inclut lors du dénombrement d’une nouvelle collection composée de plusieurs types d’éléments.',
    },
  },
  countOrderIrrelevance: {
    label: 'Indifférence de l’ordre des objets',
    question: 'Que fait l’élève s’il recompte les mêmes objets en partant d’un autre endroit ?',
    guidance: 'Gardez les mêmes objets et leur disposition. Demandez à l’élève de partir d’un autre objet ou de les parcourir autrement. Relevez son total, sa réaction et l’aide éventuelle.',
    example: 'L’élève compte six objets de gauche à droite, puis se remet à compter en partant de la droite. Il retrouve six et explique qu’on n’a ajouté ni retiré d’objet.',
    options: observedPositions, source: countingSource,
    intervention: {
      activity: 'Gardez la même collection et faites varier le point de départ. Après que l’élève a proposé une réponse, demandez-lui de la vérifier par un nouveau comptage.',
      indicator: 'Sur les mêmes objets parcourus dans deux ordres, relevez si l’élève conserve le total, comment il le vérifie et avec quelle aide.',
    },
  },
  oralInstructionWords: {
    label: 'Mots et actions de la consigne',
    question: 'Dans une consigne donnée à l’oral, comment l’élève montre-t-il ce qu’un mot ou une expression lui demande de faire ?',
    guidance: 'Notez les mots utilisés et le geste qui suit. Si vous avez remplacé un mot par une formulation familière, gardez la même tâche et relevez ce qui change. L’élève peut montrer l’action ou la réaliser.',
    example: 'À « entoure le triangle », l’élève souligne le triangle. Quand l’enseignant dit « trace un rond autour du triangle », il le fait sans autre aide.',
    options: observedPositions, source: oralLanguageSource,
    intervention: {
      activity: 'Reprenez les mots d’action à partir de gestes et de productions contrastés. Faites retrouver le verbe qui correspond, puis réutilisez-le dans une nouvelle consigne orale courte.',
      indicator: 'Relevez si l’élève montre ou réalise l’action attendue et si une reformulation est encore nécessaire.',
    },
  },
  oralInstructionGoal: {
    label: 'Résultat attendu',
    question: 'Juste après avoir entendu la consigne, comment l’élève montre-t-il ce qu’il doit obtenir ?',
    guidance: 'Précisez le résultat attendu. L’élève peut le dire, le dessiner ou choisir une production qui correspond. Relevez s’il distingue ce qu’il doit obtenir de ce qu’il doit faire en premier.',
    example: 'Après « assemble les pièces pour faire un rectangle », l’élève désigne le rectangle parmi deux productions terminées, puis attend avant de manipuler les pièces.',
    options: observedPositions, source: instructionGoalSource,
    intervention: {
      activity: 'Faites distinguer l’action et son but en montrant deux résultats possibles. Invitez l’élève à indiquer, par le moyen qui lui convient, celui que la consigne demande.',
      indicator: 'Pour une nouvelle consigne de difficulté comparable, observez si l’élève identifie le résultat attendu avant de commencer, avec le support prévu.',
    },
  },
  oralInstructionStart: {
    label: 'Démarrage de la tâche',
    question: 'Une fois le résultat attendu identifié, quelle première action l’élève engage-t-il ?',
    guidance: 'Précisez ce qui montre qu’il a compris le but. Décrivez le premier geste, l’attente ou le matériel utilisé. Si un rappel, un exemple ou un repère lui permet de commencer, notez lequel.',
    example: 'L’élève montre le modèle de la figure à reproduire. Il attend devant le matériel, puis commence à placer les pièces lorsque la première action est montrée.',
    options: observedPositions, source: taskPlanningSource,
    intervention: {
      activity: 'Séparez la présentation du but et le choix du premier geste. Proposez un repère de départ que l’élève pourra consulter, puis observez comment il s’en sert.',
      indicator: 'Relevez la première action engagée et le rappel ou le repère dont l’élève a eu besoin pour commencer une tâche comparable.',
    },
  },
  oralInstructionSequence: {
    label: 'Étapes disponibles pendant l’action',
    question: 'Après le premier geste, que fait l’élève quand il doit retrouver ou enchaîner les étapes de la consigne ?',
    guidance: 'Précisez l’ordre des étapes et celle qui est omise ou reprise. Si vous comparez deux essais, gardez la même tâche et modifiez une condition, comme le fait de laisser les étapes visibles.',
    example: 'Après une consigne orale en deux étapes de préparation du matériel, elle prend le bol et attend. Sur la même tâche, lorsque les deux étapes restent affichées, elle prend le bol puis le fouet sans rappel.',
    options: observedPositions, source: workingMemorySource,
    intervention: {
      activity: 'Affichez les étapes dans l’ordre avec un support familier et montrez comment retrouver la suivante. Comparez avec une tâche équivalente où la consigne est seulement dite, si cette variation est adaptée à l’observation.',
      indicator: 'Notez les étapes réalisées, l’ordre suivi et la manière dont l’élève retrouve la suite, avec ou sans le rappel prévu.',
    },
  },
};

export const diagnosticDomains = ['Lecture', 'Nombres et calcul', 'Langage oral'] as const;
export type DiagnosticDomain = typeof diagnosticDomains[number];

export const diagnosticSections: { title: string; domain: DiagnosticDomain; ids: DiagnosticCriterionId[] }[] = [
  { title: 'Lecture · compréhension et profils de Van Grunderbeeck', domain: 'Lecture', ids: ['readingProfile', 'readingComprehension'] },
  { title: 'Dénombrement · principes de Gelman et Gallistel', domain: 'Nombres et calcul', ids: [...countingCriterionIds] },
  { title: 'Comprendre une consigne orale', domain: 'Langage oral', ids: [...oralInstructionCriterionIds] },
];

export function diagnosticCells(id: DiagnosticCriterionId) {
  return {
    position: { key: id + '_position', options: diagnosticCriteria[id].options.map(option => option.position) },
    observation: { key: id + '_observation' },
  };
}

export function diagnosticObservationStatus(id: DiagnosticCriterionId, position: string, observation: string) {
  const selected = position.trim();
  const hasTrace = !!observation.trim();
  if (diagnosticPositionPending(selected)) return 'pending';
  if (!selected && !hasTrace) return 'empty';
  if (!diagnosticCriteria[id].options.some(option => option.position === selected)) return 'positionMissing';
  return hasTrace ? 'documented' : 'traceMissing';
}

export interface DiagnosticObservation {
  criterion: DiagnosticCriterionId;
  position: string;
  observation: string;
}

export function diagnosticIntervention({ criterion, position }: Pick<DiagnosticObservation, 'criterion' | 'position'>) {
  const definition = diagnosticCriteria[criterion];
  const selected = definition.options.find(option => option.position === position);
  return selected?.intervention ?? (position === 'Partiel ou avec aide' || position === 'Obstacle observé' ? definition.intervention : undefined);
}

export function diagnosticInterventionSource(criterion: DiagnosticCriterionId): { label: string; url?: string; cappei?: string } {
  if (criterion === 'readingProfile') return { label: 'Van Grunderbeeck, Les élèves en difficulté d’apprentissage de la lecture, p. 5–6', url: readingSource.url,
    cappei: 'Élisabeth Millat, support CAPPEI, diapos 53–64' };
  if (criterion === 'readingComprehension') return { ...comprehensionSource, cappei: 'Préconisations et Adaptations GPE DE TRAVAIL, p. 9 et 21' };
  if (countingCriterionIds.some(id => id === criterion)) {
    return { ...countingSource, cappei: 'Jean Chollet, Les 5 principes de Gelman, dossier CAPPEI, p. 1–3' };
  }
  return diagnosticCriteria[criterion].source;
}
