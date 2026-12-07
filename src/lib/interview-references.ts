// Synthèses de travail, à confronter à l'observation de l'élève.
const egron = 'Bruno Egron · Observer et évaluer l’élève en difficulté d’apprentissage';
const soavi = 'Valérie Soavi · Référentiel d’aide à l’évaluation des potentialités et des besoins d’apprentissage';
const adaptations = 'Préconisations d’adaptations · groupe de travail, 2022';
interface Reference {
  source: string;
  locator: string;
  title: string;
  match: RegExp;
  tip: string;
}

export const interviewReferences: Reference[] = [
  { source: egron, locator: 'p. 2–3', title: 'Comparer deux conditions de réalisation', match: /hypothèse|obstacle observé/i,
    tip: 'Choisissez deux tâches comparables et faites varier une seule condition. Appuyez-vous sur un geste observé, un brouillon ou la démarche décrite par l’élève avant de retenir une explication.' },
  { source: egron, locator: 'p. 3', title: 'Recueillir la démarche de l’élève', match: /point de vue|démarche de l’élève/i,
    tip: 'Revenez avec l’élève sur une tâche précise. Demandez-lui de montrer ou d’expliquer comment il a commencé. Distinguez ce qu’il décrit de ce que vous voyez sur sa production.' },
  { source: soavi, locator: 'p. 23', title: 'Distinguer le but de la consigne des étapes', match: /consigne|énoncé/i,
    tip: 'Demandez à l’élève de montrer ou d’expliquer ce qu’il doit obtenir, puis par quoi commencer. Repérez séparément la compréhension du but et le passage à l’action.' },
  { source: 'Céline Ryckebusch · Autonomie cognitive et apprentissages', locator: 'diapositives 15–17',
    title: 'Relier l’entraînement et l’usage en classe', match: /transfert en classe|classe de référence/i,
    tip: 'Choisissez une activité de classe qui appelle la même stratégie qu’en ULIS. Selon l’objectif, relevez si l’élève la reconnaît seul, après un rappel ou en consultant un référent.' },
  { source: soavi, locator: 'p. 24', title: 'Vérifier le transfert', match: /transfert en classe|classe de référence/i,
    tip: 'Choisissez une activité de classe qui mobilise la même stratégie. Vérifiez si l’élève reconnaît quand la réutiliser et quelle aide lui permet de le faire.' },
  { source: 'A. Desbiens · Identifier des besoins attentionnels', locator: 'diapositives 14–15 et 18',
    title: 'Situer un décrochage', match: /attention|concentration/i,
    tip: 'Relevez le moment où l’élève perd le fil, la tâche en cours et ce qui l’aide à reprendre. Comparez deux situations avant d’attribuer l’écart à son attention.' },
  { source: 'Formation MAP EI · Les besoins éducatifs particuliers, 25 novembre 2026',
    locator: 'Grille d’auto-évaluation de la formulation d’un BEP', title: 'Décrire une condition de réussite', match: /besoin prioritaire|BEP repéré/i,
    tip: 'Repartez d’un obstacle précis. Si la réponse désigne un outil, demandez ce que cet outil rend possible pour l’élève dans cette tâche.' },
  { source: 'Guide d’entretien entre l’enseignant, l’AESH et la famille', locator: 'p. 5',
    title: 'Situer qui rapporte une difficulté ou une aide', match: /point de vue|regards des adultes|besoin prioritaire/i,
    tip: 'Lorsque les points de vue diffèrent, attribuez chaque observation à son contexte et à son auteur par son rôle. Demandez à l’élève quelles aides il réutilise et dans quelle activité.' },
  { source: 'Élisabeth Millat · La démarche de l’enseignant spécialisé', locator: 'diapositives 9 et 12',
    title: 'Revenir sur une stratégie avec l’élève', match: /démarche de l’élève|point de vue/i,
    tip: 'Reprenez une tâche avec l’élève. Faites-lui retrouver le moment où il a utilisé un support et ce qu’il a pu faire ensuite. Cette précision aide à choisir une prochaine étape avec lui.' },
  { source: 'Caroline Desombre · Les besoins éducatifs particuliers', locator: 'diapositives 9 à 12',
    title: 'Choisir une priorité', match: /compétence visée|compétences à travailler/i,
    tip: 'À partir de ce que dit l’élève et de ce qu’observe l’équipe, choisissez un apprentissage accessible sur lequel l’enseignant peut agir maintenant.' },
  { source: 'Caroline Desombre · Les besoins éducatifs particuliers', locator: 'diapositives 6, 9–14 et 23–24',
    title: 'Hiérarchiser les besoins en contexte', match: /comparer deux pistes/i,
    tip: 'Croisez observations, évaluations et parole de l’élève. Choisissez un besoin qui freine un apprentissage important dans son contexte actuel et sur lequel l’équipe peut agir. Une ressemblance entre les conduites reste à vérifier.' },
  { source: soavi, locator: 'p. 2–3 et 24',
    title: 'Relier l’activité et la compétence visée', match: /compétence visée|besoin prioritaire/i,
    tip: 'Partez d’un geste déjà observé dans son contexte. Reprenez l’activité retenue pour définir ce que l’élève apprendra à y faire et les aides qu’il pourra mobiliser.' },
  { source: 'Caroline Desombre · Observation des difficultés transversales des élèves', locator: 'diapositives 6 à 8',
    title: 'Observer la charge de mémoire', match: /mémoire|stockage|rappel/i,
    tip: 'Faites varier la quantité d’informations à retenir dans une même tâche. Demandez à l’élève comment il s’y prend et notez l’effet d’une consigne laissée visible.' },
  { source: 'Valérie Barry-Soavi · Guide pour l’évaluation des potentialités et des besoins d’apprentissage', locator: 'p. 3',
    title: 'Situer le repérage', match: /espace|^temps$|structuration temporelle|structuration spatiale/i,
    tip: 'Dans quel espace ou sur quelle durée l’élève se repère-t-il déjà ? Comparez, par exemple, l’ordre des activités d’une matinée et leur place dans la semaine.' },
  { source: adaptations, locator: 'p. 21', title: 'Relever l’effet des aides', match: /bilan de la priorité/i,
    tip: 'Gardez les adaptations prévues. Si plusieurs aides ont été nécessaires, notez lesquelles et ce que l’élève a pu faire après chacune. Dans deux tâches comparables, relevez aussi la diminution éventuelle des rappels.' },
  { source: 'Céline Ryckebusch · Autonomie cognitive et apprentissages', locator: 'diapositives 15–17',
    title: 'Repérer une réutilisation', match: /bilan de la priorité/i,
    tip: 'Dans une autre activité, décrivez la stratégie reprise, le support choisi et l’intervention de l’adulte. Précisez si l’élève a reconnu seul quand utiliser la stratégie ou si un lien lui a été rappelé.' },
  { source: 'Formation MAP EI · Les outils spécialisés, 2 décembre 2026', locator: 'La programmation adaptée des objectifs d’apprentissage',
    title: 'Décider de la suite d’un objectif', match: /bilan de la priorité|régulation|perspectives à articuler/i,
    tip: 'À partir des réussites relevées avec l’équipe, quel objectif est atteint, lequel poursuivre et lequel ajuster ? Précisez l’observation qui motive ce choix.' },
  { source: adaptations, locator: 'p. 1', title: 'Entrée dans l’activité', match: /posture|motivation/i,
    tip: 'Lorsque le but de la tâche est annoncé et illustré, quel premier geste l’élève entreprend-il ?' },
  { source: adaptations, locator: 'p. 1', title: 'Du concret à la représentation', match: /math|nombres|problèmes|géométrie/i,
    tip: 'Comparez une même tâche avec du matériel puis avec un dessin. À quel passage l’élève a-t-il besoin d’aide ?' },
  { source: adaptations, locator: 'p. 4', title: 'Planification', match: /autonomie|initiative|organisation|attention/i,
    tip: 'Observez quelle étape l’élève engage seul et à quel moment un repère visuel ou un rappel devient utile.' },
  { source: adaptations, locator: 'p. 8', title: 'Production écrite', match: /écriture|écrire|écrit/i,
    tip: 'Comparez les idées que l’élève peut dicter avec celles qu’il arrive à écrire pour préciser ce qui limite sa production.' },
  { source: adaptations, locator: 'p. 8', title: 'Expression et consigne orale', match: /oral|dire|langage/i,
    tip: 'Laissez un temps de réponse après une consigne courte. Que montre la reformulation de l’élève sur sa compréhension ?' },
  { source: adaptations, locator: 'p. 9', title: 'Décodage et compréhension', match: /lecture|lire/i,
    tip: 'Comparez ce que l’élève comprend quand il lit lui-même un court passage et quand quelqu’un le lui lit.' },
  { source: adaptations, locator: 'p. 21', title: 'Évaluation avec étayage', match: /évaluation|bilan/i,
    tip: 'Gardez les aides familières et notez laquelle permet la réussite. Un progrès peut se voir dans la diminution des rappels.' },
];

export function referencesFor(topic: string, label: string) {
  const matchingLabel = interviewReferences.filter(r => r.match.test(label));
  const matchingDomain = interviewReferences.filter(r => r.match.test(topic));
  return [...new Set([...matchingLabel, ...matchingDomain])].slice(0, 2);
}
