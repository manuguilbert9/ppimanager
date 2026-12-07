import type { UlisPage, UlisRow } from './ulis-template';

function item(key: string, label: string, options?: string[]): UlisRow {
  return { label, cells: [{ key: `bep_${key}`, options }] };
}

export const bepPages: UlisPage[] = [
  {
    page: 17,
    title: "Comportement face aux activités",
    tables: [
      {
        title: "Comportement face aux activités",
        columns: ["Item", "Positionnement"],
        rows: [
          item("stabilite_psychomotrice", "Stabilité psychomotrice", [
            "Ne peut pas tenir en place",
            "Immobile sur de très courts moments",
            "Immobile sur des temps plus longs",
            "Reste calme sauf dans le cas d'événements troublants",
            "Stable même s'il se produit des événements perturbateurs",
            "Très stable en toutes circonstances",
          ]),
          item("confiance_en_soi", "Confiance en soi", [
            "Aucune confiance en soi",
            "Sentiment d'infériorité",
            "Sous estime ses possibilités",
            "Modeste, à encourager",
            "A confiance en soi",
            "Se sur-estime",
          ]),
          item("sentiment_de_competences", "Sentiment de compétences", [
            "Paralysé par l'anxiété",
            "Anxieux mais parvient à contrôler quand on lui fait sentir qu'il pourrait réussir",
            "L'anxiété n’apparaît que face à certaines difficultés",
            "Commence à prendre confiance en ce qu'il peut faire",
            "Attitude sereine devant la tâche à accomplir",
          ]),
          item("surmonter_une_difficulte", "Surmonter une difficulté", [
            "Peur de ne pas réussir, abandon, n'accepte pas les erreurs",
            "Poursuit la tâche à condition d'être relancé",
            "Capable d'efforts limités dans le temps",
            "Soutient l'effort et accepte ses erreurs",
            "Cherche à aller au bout et à faire mieux",
          ]),
          item("organisation_materielle", "Organisation matérielle", [
            "Est désorganisé",
            "Prévoit le déroulement de son action à court terme",
            "Capable d’appliquer une méthode",
            "Organise tout ce qu'il fait",
          ]),
          item("soin", "Soin", [
            "brouillon",
            "N'apporte du soin qu'à certaines choses",
            "Soigneux",
            "Très soigneux",
          ]),
          item("interet", "Intérêt", [
            "Désintérêt total",
            "Parfois de l’intérêt",
            "Intérêt pour quelques activités privilégiées",
            "Intérêt convenable pour tout",
            "Grand intérêt",
          ]),
          item("autonomie", "Autonomie", [
            "Dépendant de l'adulte",
            "Sollicite souvent l'adulte pour effectuer une tâche",
            "Commence à se détacher de l'adulte",
            "Est capable de travailler seul sur certains tâches",
            "Est capable de travailler seul en toutes circonstances",
          ]),
          item("rythme_de_travail", "Rythme de travail", [
            "Très lent",
            "Lent",
            "Normal",
            "Rapide",
          ]),
          item("rythme_efficace", "Efficace", ["Oui", "Non"]),
          item("respect_du_materiel", "Respect du matériel", [
            "Aucun respect",
            "Respect uniquement son matériel",
            "Respecte le matériel collectif",
          ]),
        ],
      },
    ],
  },
  {
    page: 18,
    title: "Relations sociales · Autonomie et initiative · Fonctions réceptives · Fonctions de stockage et de rappel de l’information",
    tables: [
      {
        title: "Relations sociales",
        columns: ["Item", "Positionnement"],
        rows: [
          item("stabilite_du_caractere", "Stabilité du caractère", [
            "Humeur changeant sans raison",
            "Humeur sensible aux influences",
            "Sensibles aux contrariétés",
            "Humeur égale",
            "Égalité d'humeur contre vents et…",
          ]),
          item("discipline", "Discipline", [
            "Opposition / rejet",
            "Discipline satisfaisante",
            "discipliné",
            "Très respectueux des règles",
          ]),
          item("relation_a_l_adulte", "Relation à l'adulte", [
            "Réservé / craintif",
            "Opposant",
            "En confiance",
            "fusionnel",
          ]),
          item("relation_aux_autres", "Relation aux autres", [
            "rejet des pairs avec une forte agressivité,",
            "Rejet des pairs sans agressivité",
            "Intérêt pour un pair en particulier",
            "Intérêt pour les pairs et est recherché par ses pairs",
            "Bonne qualité de relation aux autres",
          ]),
          item("capacites_de_cooperation", "Capacités de coopération", [
            "individualiste",
            "Manifestations rares d'attention aux autres",
            "Coopère avec ses amis",
            "Accepte de coopérer avec les autres",
            "Demande à coopérer avec les autres",
          ]),
        ],
      },
      {
        title: "Autonomie et initiative",
        columns: ["Item", "Positionnement"],
        rows: [
          item("autonomie_generale_de_la_personne", "Autonomie générale de la personne", [
            "Dépendant des autres",
            "Dépendance partielle (selon les activités, les déplacements)",
            "Peut et commence à se passer des autres",
            "Utilise les adaptions et compensations pour être autonome",
            "Est autonome",
          ]),
          item("initiative", "Initiative", [
            "passif",
            "Suit les autres",
            "Suggère des choses, commence à demander de l'aide",
            "Suggère et anime",
            "Prend des initiatives de plus en plus souvent",
          ]),
        ],
      },
      {
        title: "Fonctions réceptives",
        columns: ["Item", "Positionnement"],
        rows: [
          item("attention", "Attention", [
            "Très évasive et parasitée",
            "Attention sur certaines activités",
            "Attention parasitée",
            "Attention peu parasitée par l’environnement",
            "Très attentif",
          ]),
          item("concentration", "Concentration", [
            "Pas de concentration",
            "Concentration dépendante de la motivation",
            "Fait preuve de concentration sur un temps moyen",
            "Fait preuve de concentration pendant de longs moments et dans toutes les tâches",
          ]),
        ],
      },
      {
        title: "Fonctions de stockage et de rappel de l’information",
        columns: ["Item", "Positionnement"],
        rows: [
          item("memorisation_a_ct", "Mémorisation à CT", [
            "Pas de mémoire à court terme",
            "Retient une information à CT",
            "Retient plusieurs informations à CT",
            "Traite les informations de la MCT",
            "Active des informations stockées en mémoire à LT pour traiter une information stockée à CT",
          ]),
          item("memoire_a_lt", "Mémoire à LT", [
            "Ne conserve pas l’information",
            "Rappelle une partie de l’information",
            "Rappelle l’information à LT",
            "Transfère l'information dans d'autres activités",
          ]),
        ],
      },
    ],
  },
  {
    page: 19,
    title: "Fonctions expressives · Fonctions d’organisation et traitement mental de l’information",
    tables: [
      {
        title: "Fonctions expressives",
        columns: ["Item", "Positionnement"],
        rows: [
          item("communiquer", "Communiquer", [
            "N’entre pas en communication verbale ou non verbale",
            "Entre en communication de manière non verbale",
            "Entre en communication de manière verbale mais des difficultés pour s’exprimer, articuler",
            "Communique en se faisant comprendre mais des difficultés dans la cohérence du discours ou dans le lexique",
            "Entre en communication en se faisant comprendre et ayant un discours construit et adapté à la situation",
          ]),
          item("motricite_globale", "Motricité globale", [
            "Pas de contrôle des gestes",
            "Manque de tonicité",
            "Manque de coordination",
            "latéralisé",
            "Gestes coordonnés",
            "Dissociation des mouvements",
          ]),
          item("motricite_fine", "Motricité fine", [
            "Se saisit de l'objet, préhension",
            "Tient correctement l'outil scripteur",
            "Utilisation saccadée",
            "Utilisation fluide",
            "Précision, efficience",
          ]),
        ],
      },
      {
        title: "Fonctions d’organisation et traitement mental de l’information",
        columns: ["Item", "Positionnement"],
        rows: [
          item("conceptualisation", "Conceptualisation", [
            "Accorde un sens à une posture, un objet",
            "Accorde un sens à une photo",
            "Accorde un sens à un dessin, un pictogramme",
            "Accorde un sens à un mot",
          ]),
          item("abstraction", "Abstraction", [
            "N’arrive pas à construire des images mentales",
            "Besoin de manipulation pour comprendre une situation, un élément",
            "Besoin de contextualisation pour comprendre une situation, un élément",
            "besoin de dessiner schématiser, ou symboliser une situation, un élément",
            "Arrive à mentaliser une information, un élément et lui donner du sens",
          ]),
          item("categorisation", "Catégorisation", [
            "Catégorise des éléments perceptifs (dur/mou…)",
            "Catégorisation formelle (concret)",
            "Catégorisation fonctionnelle (ex : ce qui se mange)",
            "Catégorisation (ex : tous les véhicules)",
          ]),
          item("raisonnement", "Raisonnement", [
            "N’arrive pas à raisonner",
            "Analyse la situation",
            "Utilise le bon outil ou la bonne stratégie",
            "Vérifie, contrôle son travail métacognition",
            "Sait transférer le raisonnement dans un autre contexte",
          ]),
        ],
      },
    ],
  },
  {
    page: 20,
    title: "Dire · Lire · Écrire",
    tables: [
      {
        title: "Dire",
        columns: ["Item", "Positionnement"],
        rows: [
          item("maniere_de_s_exprimer", "Manière de s'exprimer", [
            "Mutique / parle beaucoup",
            "Communication non verbale",
            "Émet des sons, des bruits",
            "S’exprime par mots",
            "S'exprime par phrases simples",
            "Phrases complexes",
          ]),
          item("syntaxe_orale", "Syntaxe orale", [
            "Phrases simples mal construites",
            "Phrases simples bien construites",
            "Phrases complexes mal construites",
            "Phrases complexes bien construites",
          ]),
          item("lexique_vocabulaire", "Lexique Vocabulaire", [
            "Comprend quelques mots de la vie courante",
            "Utilise quelques mots de la vie courante",
            "Comprend le vocabulaire simple, les termes…",
            "Utilise les termes génériques",
            "Comprend le vocabulaire plus précis",
            "Utilise le vocabulaire plus précis",
          ]),
          item("comprehension_de_consignes", "Compréhension de consignes", [
            "Comprend les consignes simples",
            "Comprend les consignes complexes",
          ]),
          item("comprehension_orale", "Compréhension orale", [
            "Compréhension d’un message simple",
            "Compréhension d'un message complexe",
            "Compréhension d'une histoire lue",
            "Compréhension de l'implicite",
          ]),
        ],
      },
      {
        title: "Lire",
        columns: ["Item", "Positionnement"],
        rows: [
          item("conscience_phonologique", "Conscience phonologique", [
            "Segmente le mot en syllabes",
            "Segmente la phrase en mots",
            "Repère une syllabe",
            "Perception des phonèmes voyelles",
            "Perception des phonèmes consonnes",
            "Capable de jouer avec les sons",
          ]),
          item("lecture_decodage", "Lecture décodage", [
            "Associe graphies et phonies simples (les voyelles)",
            "Associe graphies et phonies simples (les consonnes)",
            "Associe graphies et phonies complexes",
            "Sait fusionner pour lire une syllabe",
            "Lecture de mots",
            "Lecture de phrases",
          ]),
          item("lecture_comprehension", "Lecture compréhension", [
            "Comprend un mot lu",
            "Comprend une phrase simple / complexe",
            "Comprend un texte court / long",
            "Comprend l'implicite lu",
          ]),
          item("degre_de_lecture", "Degré de lecture", [
            "Reconnaissance globale de mots outils, courants",
            "Déchiffrage mais lecture hésitante",
            "Lecture fluide",
            "Lecture fluide + ponctuation",
            "intonation",
          ]),
        ],
      },
      {
        title: "Écrire",
        columns: ["Item", "Positionnement"],
        rows: [
          item("graphisme", "Graphisme", [
            "Tenu de l'outil scripteur",
            "Suivre une trace existante",
            "Gestes graphiques simples / complexes",
            "Tracer des lettres en cursive",
            "Écrire sur une ligne, entre 2 lignes",
            "Écrire sur format Seyes",
          ]),
          item("copie", "Copie", [
            "S'oriente dans l'espace feuille",
            "Copie un mot / phrase / texte",
            "Mise en place de stratégies de copie efficientes",
            "Respect de la mise en page",
          ]),
          item("encodage", "Encodage", [
            "Code des sons simples / complexes",
            "Syllabes avec sons simples",
            "Syllabes avec sons complexes",
            "Écriture phonétique de mots",
            "Écriture phonétique de phrase avec segmentation de la phrase en mots",
            "Stratégies d'écriture (réutiliser la syllabe d'un mot connu...)",
          ]),
          item("ecriture_orthographe", "Écriture orthographe", [
            "Écrire de manière orthographique les mots outils, courants",
            "Respect des règles de ponctuation",
            "Phrases syntaxiquement correctes",
            "Respect des règles d'accords simples dans le GN",
          ]),
          item("redaction_organisation_des_idees", "Rédaction organisation des idées", [
            "N'a pas d'idées, bloque",
            "A des idées hors contexte",
            "A des idées mais ne parvient pas à les organiser",
            "Parvient à organiser ses idées",
            "Sait organiser un texte",
          ]),
        ],
      },
    ],
  },
  {
    page: 21,
    title: "Numération · Techniques opératoires · Outils mathématiques · Problèmes",
    tables: [
      {
        title: "Numération",
        columns: ["Item", "Positionnement"],
        rows: [
          item("suite_numerique", "Suite numérique", [
            "Suite numérique non sécable",
            "Suite numérique sécable",
            "Capable de partir d’un autre nombre que 1",
            "Peut compter à rebours",
            "Suite numérique jusque ...",
          ]),
          item("suite_jusque", "Suite numérique jusque…"),
          item("comprehension_du_nombre", "Compréhension du nombre", [
            "Dénombrement",
            "Mémorise le cardinal de la collection dénombrée",
            "Associe quantité dénombrée et nombre jusque ...",
            "Met en place des stratégies pour les grandes quantités",
          ]),
          item("quantite_jusque", "Quantité dénombrée et nombre jusque…"),
          item("systeme_de_numeration_decimale", "Système de numération décimale", [
            "Sait ce qu'est une unité",
            "dizaine",
            "centaine",
            "Unités de mille ...",
            "Connaît la valeur des chiffres en fonction de leur position dans l'écriture des nombres",
          ]),
          item("lire_les_nombres_jusque", "Lire les nombres jusque…"),
          item("ecrire_les_nombres", "Écrire les nombres"),
          item("comparer", "Comparer", [
            "Compare globalement des petites quantités",
            "Compare des quantités en faisant du terme à terme",
            "Compare en faisant des groupements",
            "Compare en utilisant une procédure de dénombrement",
            "Compare en utilisant les termes plus petit plus grand",
            "Utilise les signes < > =",
          ]),
          item("relations_entre_les_nombres", "Relations entre les nombres", [
            "Connaît les tables d'additions jusque 10",
            "Connaît les doubles",
            "Les moitiés",
            "Les compléments à 10",
            "Les compléments à 100",
          ]),
        ],
      },
      {
        title: "Techniques opératoires",
        columns: ["Item", "Positionnement"],
        rows: [
          item("sens_des_operations", "Sens des opérations", [
            "Comprend le sens de l'addition",
            "Comprend le sens de la soustraction",
            "Comprend le sens de la multiplication",
            "Comprend le sens de la division, du partage",
          ]),
          item("maitrise_de_la_technique_addition_et_soustraction", "Maîtrise de la technique (addition et soustraction)", [
            "Sait poser une addition",
            "Sait calculer une addition sans retenues",
            "Sait calculer une addition avec retenues",
            "Sait poser une soustraction (plus grand en haut)",
            "Sait calculer une soustraction sans retenues",
            "Sait calculer une soustraction avec retenues",
          ]),
          item("maitrise_de_la_technique_multiplication_et_division", "Maîtrise de la technique (multiplication et division)", [
            "Multiplication par un nombre un chiffre",
            "Multiplication par un nombre à plusieurs chiffres",
            "Multiplication par un nombre décimal",
            "Division par un nombre à un chiffre",
            "Division par un nombre à plusieurs chiffres",
            "Division par un nombre décimal",
          ]),
        ],
      },
      {
        title: "Outils mathématiques",
        columns: ["Item", "Positionnement"],
        rows: [
          item("utilisation_des_outils_d_aide_en_mathematiques", "Utilisation des outils d'aide en mathématiques", [
            "Sait utiliser une bande numérique",
            "Sait utiliser son tableau de nombres",
            "Sait utiliser un compteur numérique",
            "Sait utiliser une calculatrice",
          ]),
        ],
      },
      {
        title: "Problèmes",
        columns: ["Item", "Positionnement"],
        rows: [
          item("resolution_de_problemes", "Résolution de problèmes", [
            "Comprend le sens du problème",
            "Utilise et sélectionne les informations utiles",
            "Schématise l'énoncé problème",
            "Choisit le bon calcul entre l'addition et la soustraction",
            "Idem entre les 4 opérations",
            "Capable de vérifier son résultat, la cohérence",
          ]),
        ],
      },
    ],
  },
  {
    page: 22,
    title: "Structuration temporelle · Structuration spatiale",
    tables: [
      {
        title: "Structuration temporelle",
        columns: ["Item", "Positionnement"],
        rows: [
          item("le_jour", "Le jour", [
            "Se repère dans la journée (moments de la journée)",
            "Connaît les jours de la semaine (comptine)",
            "Peut donner le nom du jour",
            "Peut associer aux jours de la semaine des événements de classe",
            "Peut donner le jour précédent et suivant",
            "Se repère dans la semaine de classe",
          ]),
          item("chronologie", "Chronologie", [
            "Repère des événements dans l'année, des moments cycliques",
            "Sait utiliser des calendriers divers pour se repérer",
          ]),
          item("structuration_temporelle_l_heure", "Structuration temporelle : l'heure", [
            "L'élève sait à quoi sert l'horloge",
            "L'élève connaît les fonctions des aiguilles",
            "Lit des heures simples (demie- heure ; quart d'heure)",
            "Lit des heures complexes",
            "Connaît les relations heures / minutes",
            "Calcule des durées",
          ]),
        ],
      },
      {
        title: "Structuration spatiale",
        columns: ["Item", "Positionnement"],
        rows: [
          item("du_proche_a_l_eloigne", "Du proche à l'éloigné", [
            "Se repère dans la classe",
            "Se repère dans l'école",
            "Se repère dans le quartier",
            "Situe sa ville sur une carte de France",
            "Situe la France sur une carte d’Europe",
            "Sur une carte du monde",
          ]),
          item("topologie", "Topologie", [
            "Se repère sur sa table",
            "Sur l'espace feuille",
            "latéralité",
            "Connaissance des termes au dessus, au dessous, à droite, à gauche...",
          ]),
        ],
      },
    ],
  },
];
