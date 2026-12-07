# Application PPIManager

## Description Générale

PPIManager est une application web conçue pour les enseignants, coordinateurs et professionnels de l'éducation spécialisée. Son objectif principal est de simplifier et d'optimiser la création, la gestion et le suivi des Projets Pédagogiques Individualisés (PPI) pour les élèves à besoins éducatifs particuliers.

L'application centralise toutes les informations relatives à un élève, structure la rédaction des PPI en sections claires, et intègre des outils d'intelligence artificielle pour assister les professionnels dans leur travail. En automatisant les tâches répétitives et en fournissant des suggestions pertinentes, PPIManager permet de se concentrer sur l'essentiel : la mise en place d'un accompagnement pédagogique de qualité, cohérent et véritablement individualisé.

---

## Cahier des Charges Fonctionnel

### 1. Gestion des Élèves et des Classes

#### Objectif
Permettre une gestion centralisée et claire des fiches élèves et de leur appartenance à une classe.

#### Interface Utilisateur
-   **Page "Classes"** : Une page affichant une table simple listant toutes les classes. Chaque ligne montre le nom de la classe et le nom de l'enseignant. Un bouton "Ajouter une classe" est visible en haut de la page.
-   **Page "Élèves"** : Une page principale affichant une table de tous les élèves. Les colonnes incluent une photo d'avatar, le nom complet de l'élève, sa classe, l'âge, le statut de son PPI (ex: Brouillon, Validé), et la date de dernière modification. Les en-têtes de colonnes permettent de trier la liste. Un bouton "Ajouter un élève" est présent.
-   **Actions par ligne** : Sur les deux listes, chaque ligne possède un menu d'actions (via une icône "trois points") permettant de "Modifier" ou "Supprimer" l'élément.

#### Fonctionnalités
-   **Ajouter/Modifier une classe** : Une fenêtre modale (pop-up) apparaît avec des champs pour le nom de la classe et le nom de l'enseignant.
-   **Ajouter/Modifier un élève** : Une fenêtre modale plus détaillée permet de saisir les informations administratives de l'élève (nom, prénom, date de naissance...) et de l'assigner à une classe via un menu déroulant.
-   **Supprimer un élément** : Une boîte de dialogue de confirmation apparaît pour éviter les suppressions accidentelles. Pour un élève, il faut retaper son prénom pour valider la suppression.

---

### 2. Éditeur de PPI

#### Objectif
Fournir une interface structurée et intuitive pour créer et modifier le Projet Pédagogique Individualisé d'un élève.

#### Interface Utilisateur
-   **Page principale** : La page est dédiée à un seul élève, dont le nom est affiché en grand dans l'en-tête.
-   **Sections distinctes** : Le contenu du PPI est divisé en sections claires, chacune présentée dans une "carte" (un bloc visuel) avec un titre et une couleur de fond subtilement différente pour une identification facile :
    1.  **Informations administratives** (bleu clair)
    2.  **Profil global de l'élève** (gris clair)
    3.  **Points d'appui** (vert clair)
    4.  **Difficultés** (rose/rouge clair)
    5.  **Besoins éducatifs** (bleu ciel)
    6.  **Objectifs prioritaires** (violet clair)
-   **Contenu des sections** : Chaque carte contient des champs de formulaire (champs de texte, listes à puces, menus déroulants) correspondant à son contenu. Les listes d'éléments (ex: "Points d'appui") permettent d'ajouter ou de supprimer des items dynamiquement.
-   **Bouton de sauvegarde** : Un bouton "Sauvegarder les modifications" apparaît en bas à droite de l'écran, de manière flottante, uniquement si des changements ont été apportés.

#### Fonctionnalités
-   **Saisie structurée** : L'utilisateur remplit les champs dans chaque section.
-   **Gestion dynamique des listes** : L'utilisateur peut ajouter autant de points forts, de difficultés, de besoins ou d'objectifs qu'il le souhaite.
-   **Sauvegarde automatique** : Les modifications sont sauvegardées en une seule fois via le bouton flottant.

---

### 3. Bibliothèque d'Éléments Réutilisables

#### Objectif
Faire gagner du temps et assurer la cohérence en centralisant les formulations communes pour les besoins, objectifs, etc.

#### Interface Utilisateur
-   **Dans l'éditeur de PPI** : Les champs de saisie pour les listes (besoins, points forts, etc.) sont des "combobox". En tapant, l'utilisateur voit une liste de suggestions issues de la bibliothèque. Il peut soit sélectionner une suggestion, soit créer une nouvelle entrée.
-   **Page "Bibliothèque"** : Une page dédiée avec un menu vertical listant toutes les catégories d'éléments (ex: "Aménagements pédagogiques", "Difficultés cognitives"). En cliquant sur une catégorie, la liste des éléments enregistrés s'affiche dans la zone principale.

#### Fonctionnalités
-   **Auto-complétion** : Le système suggère des éléments existants lors de la saisie dans l'éditeur de PPI.
-   **Alimentation automatique** : Toute nouvelle entrée créée dans un PPI est automatiquement ajoutée à la bibliothèque pour être réutilisée plus tard.
-   **Consultation centralisée** : Les utilisateurs peuvent parcourir et gérer l'ensemble des éléments de la bibliothèque sur la page dédiée.

---

### 4. Assistance par Intelligence Artificielle

#### Objectif
Assister l'utilisateur dans les tâches de rédaction et d'analyse en fournissant des suggestions intelligentes et contextuelles.

#### Interface Utilisateur
-   **Boutons "Suggérer par IA"** : Dans les sections "Besoins" et "Objectifs" de l'éditeur de PPI, un bouton avec une icône d'étincelles est présent.
-   **Affichage des suggestions** : Après un clic, une zone apparaît sous le bouton, présentant une liste de suggestions (ex: 3 à 5 besoins pertinents). Chaque suggestion est un bouton cliquable.
-   **Assistant Conversationnel (Chatbot)** : Une icône "robot" dans la barre de navigation latérale ouvre un panneau de chat. L'utilisateur peut y poser des questions pédagogiques générales.

#### Fonctionnalités
-   **Suggestions de besoins** : L'IA analyse les sections "Points d'appui" et "Difficultés" pour proposer des besoins éducatifs adaptés.
-   **Suggestions d'objectifs** : L'IA analyse le profil complet de l'élève pour proposer des objectifs d'apprentissage prioritaires.
-   **Ajout en un clic** : Cliquer sur une suggestion l'ajoute directement au champ correspondant dans le PPI.
-   **Expert Pédagogique** : Le chatbot peut définir des termes techniques, expliquer des méthodes pédagogiques ou donner des idées d'activités.

---

### 5. Pilotage et Groupes de Travail

#### Objectif
Offrir une vue d'ensemble des objectifs de tous les élèves et aider à la création de groupes de besoin homogènes.

#### Interface Utilisateur
-   **Page "Pilotage"** : Une page avec un bouton principal "Lancer l'analyse par IA". Une fois l'analyse terminée, la page affiche des cartes, chacune représentant un "groupe de travail" suggéré.
-   **Carte de Groupe** : Chaque carte affiche un titre de groupe (ex: "Développement de la lecture fluide"), une brève justification, et la liste des élèves concernés avec leur objectif spécifique.
-   **Page "Groupes"** : Une page listant tous les groupes qui ont été sauvegardés. Chaque ligne permet de voir les détails, modifier, supprimer ou exporter la fiche du groupe.

#### Fonctionnalités
-   **Analyse IA** : L'IA analyse tous les objectifs actifs de tous les élèves et les regroupe par similarité sémantique et par niveau.
-   **Sauvegarde des groupes** : L'utilisateur peut sauvegarder les groupes suggérés qui lui semblent pertinents.
-   **Gestion des groupes** : L'utilisateur peut ensuite modifier manuellement les groupes sauvegardés (changer le titre, ajouter/retirer un élève).

---

### 6. Export de Documents

#### Objectif
Permettre de générer des documents Word (.docx) propres et professionnels à partir des données de l'application.

#### Interface Utilisateur
-   **Boutons "Exporter"** : Des boutons d'export sont présents à plusieurs endroits :
    -   Sur la liste des PPI, pour exporter le PPI complet d'un élève.
    -   Dans l'en-tête de l'éditeur de PPI, un bouton "Générer un écrit" pour exporter une synthèse rédigée par l'IA.
    -   Sur la liste des groupes de travail sauvegardés.

#### Fonctionnalités
-   **Export de PPI** : Génère un document Word complet, bien formaté, reprenant toutes les sections du PPI.
-   **Export de Synthèse** : L'IA rédige un texte de présentation de l'élève (environ 300 mots) basé sur son profil, et l'exporte au format Word.
-   **Export de Fiche Groupe** : Génère une fiche de suivi simple pour un groupe de travail, listant les participants et leur objectif.
-   **Téléchargement** : Le clic sur un bouton d'export lance directement le téléchargement du fichier .docx sur l'ordinateur de l'utilisateur.

### Entretien guidé du PPI

Depuis une fiche élève, ouvrir **Entretien guidé**. Le parcours de construction reprend les renseignements manquants, les réussites et obstacles du domaine choisi, puis une ligne du plan individualisé. Le parcours de bilan reprend cette ligne et prépare la régulation annuelle. Les autres rubriques sont accessibles par page et tableau. Chaque validation enregistre la cellule dans la trame utilisée par l’export Word. Les observations reportées restent vides.

**Renseigner le PPI complet** enchaîne les renseignements, les diagnostics, l’analyse des besoins et les priorités sélectionnées dans un seul entretien. Choisissez aussi, selon le dossier, les bilans, les emplois du temps, le parcours professionnel ou la grille détaillée des BEP. Les cellules déjà renseignées sont reprises. Vous pouvez dicter vos réponses, reporter une question ou une section et reprendre le même brouillon. **Relire avant export** ouvre la synthèse du dossier.

Sur la première page du PPI, **Entretien à reprendre** rouvre le brouillon sur la rubrique choisie. **Observations à réaliser** donne accès aux critères encore à observer et aux préparations de suivi. **Préparations à relire** conduit à la priorité dont les repères ont changé. Une observation déjà présente dans le brouillon se reprend depuis ce brouillon.

Le parcours **Faire une évaluation diagnostique** permet de choisir les profils de lecteur de Van Grunderbeeck, les cinq principes de dénombrement de Gelman et Gallistel ou la compréhension d’une consigne orale. Pour la consigne orale, l’entretien distingue les mots d’action, le résultat attendu, le démarrage et le maintien des étapes pendant la tâche. Les questions apparaissent aussi lorsque la priorité porte sur le domaine correspondant. La trame diagnostique et l’export Word reprennent le positionnement et l’observation approuvés par l’enseignant.

En lecture, **Comparer les deux lectures** aide à relever le même aspect du sens après une lecture par l’élève et une lecture par l’adulte. Chaque relevé conserve le texte, les aides et ce que l’élève dit ou montre. Le contraste reste lié aux textes observés. Si une réponse a été donnée pendant la reprise ou si les textes sont trop différents, l’entretien propose une comparaison à préparer. Le profil de lecteur garde son propre positionnement.

Dans **Transfert en classe**, **Préparer une situation de dénombrement en classe** reprend une observation validée. Choisissez le principe à travailler et l’action attendue de l’élève, par exemple donner un total, préparer une quantité, comparer ou distribuer. L’entretien prépare une activité, les aides à garder et le geste à relever. La proposition peut être reprise dans une rubrique **Évaluation** encore vide, avec le moment d’observation saisi ou dicté.

Sur une ligne du plan disponible, **Comparer deux pistes de priorité** rapproche les points d’appui, les obstacles et les observations diagnostiques des deux domaines choisis. L’analyse facultative demande une précision si les observations et l’activité de classe ne permettent pas de départager les pistes. Les extraits cités sont vérifiés dans les observations transmises. Le bouton **Choisir** prépare le parcours correspondant. Le plan est renseigné à la validation des réponses dans l’entretien.

Dans **Bilan de la priorité**, **Relever la réutilisation en classe** permet d’ajouter jusqu’à quatre relevés dans le même bilan. Chaque relevé conserve sa date ou sa séance, sa tâche, ses aides et le geste de l’élève. Tu peux dicter une observation ou les aides utilisées dans le relevé choisi. La synthèse relit les conditions de réussite avant la validation des relevés et de la suite prévue.

Après validation du bilan, **Préparer la prochaine révision** est aussi disponible depuis la relecture. **Proposer la prochaine compétence** s’appuie sur le bilan, le critère précédent et, s’il est renseigné, le constat saisi à l’ouverture. Les citations indiquent lequel des deux relevés est repris. La compétence et son motif sont modifiables avant de créer la révision. Le motif apparaît dans Word.

La précision saisie ou dictée lors du choix peut être reprise dans l’entretien. Elle reste visible dans le récit, le **Besoin prioritaire** et la **Compétence visée**, puis revient à l’ouverture du brouillon. Une activité prévue situe l’objectif. L’entretien demande un geste effectivement observé lorsqu’il manque pour formuler le besoin.

Sur une question diagnostique, **Préparer une observation** permet d’adapter et d’enregistrer une tâche, les conditions d’aide à comparer et ce qu’il faudra relever. Depuis **Relire avant export**, **Reprendre l’observation** rouvre un critère à préciser et affiche sa préparation. Le document Word reprend le constat et le positionnement validés après l’observation.

**Décrire deux essais** permet de comparer deux situations déjà observées. Indiquez la tâche, l’aide utilisée et le geste ou les paroles de l’élève pour chaque essai. Vous pouvez choisir l’observation à dicter. L’entretien met en regard ce qui a changé et demande une précision si nécessaire. Le PPI et Word reprennent les deux relevés et la synthèse validée.

Après le récapitulatif du diagnostic, **Construire une priorité à partir du diagnostic** ouvre le parcours du même domaine. Sur les rubriques **Point d’appui**, **Obstacle observé** et **Besoin prioritaire**, **Proposer à partir des observations** reprend les notes enregistrées pour le domaine et, le cas échéant, les points de vue recueillis pour la ligne de priorité. L’assistant affiche les extraits utilisés ou pose une question si un fait manque. La formulation reste modifiable avant validation.

Pendant la rédaction du plan, **S’appuyer sur les observations du diagnostic** montre les faits validés et, selon les résultats, un geste à essayer ou un indice de progrès à relever. La relance aide à préciser le geste de l’adulte, l’activité de classe ou les conditions de l’évaluation. L’enseignant choisit la piste qu’il souhaite intégrer au PPI.

**Commencer par un récit** permet de raconter ou de dicter une situation de classe. Après analyse, chaque proposition présente ses extraits et une formulation modifiable. Seules les propositions cochées et confirmées complètent les rubriques vides. L’entretien reprend ensuite les questions restantes.

Chaque priorité dispose de deux rubriques facultatives dans **Point de vue de l’élève et regards croisés**. L’une conserve ce que l’élève exprime, y compris par un choix montré. L’autre garde les observations des adultes, attribuées par rôle et situées en classe, dans le dispositif ou à la maison. Les formulations confirmées se retrouvent dans la relecture et dans Word. Elles servent de repères aux questions de la priorité correspondante.

Dans **Point de vue de l’élève**, **Décrire la réponse de l’élève** distingue la situation, les choix proposés, ce que l’élève dit ou montre et l’usage du support observé pendant la tâche. La réponse de l’élève peut être dictée. **Besoin prioritaire** affiche les regards déjà recueillis pour la même priorité et permet de les reprendre pour choisir le besoin ou préparer un essai.

Si une précision manque, l’entretien explique son utilité et demande l’information la plus importante pour poursuivre. Il tient compte des réponses précédentes et conserve l’attribution des témoignages lorsqu’elle est donnée.

Sur un PPI déjà commencé, l’entretien propose d’abord une priorité en cours dans la dernière révision. Si une ancienne ligne ne mentionne pas son domaine, le choisir avant de poursuivre. Le domaine retenu est associé à la ligne lors de la validation d’une réponse pédagogique et apparaît aussi à la relecture et dans Word.

**Enregistrer le brouillon et quitter** conserve le récit, la réponse en cours et les rubriques reportées dans le dossier. À la réouverture de l’entretien, reprendre ou supprimer le brouillon. La relecture du plan rapproche l’obstacle, le besoin, l’objectif, les actions et l’évaluation pour faciliter les corrections. Une relecture par l’IA peut proposer des questions avec les extraits comparés. **Faire le bilan de cette priorité** reprend la ligne et la date de révision sélectionnées, puis distingue le bilan de la priorité de la date et des rubriques du bilan annuel.

Depuis **Relire avant export**, **Relire la cohérence de cette priorité** ouvre la relecture d’une ligne déjà saisie. Elle rapproche la compétence du geste attendu et vérifie que l’évaluation permet de voir ce geste dans les conditions d’aide prévues. Après un signalement, **Corriger** ouvre directement la rubrique. **Retravailler dans l’entretien** reprend la question et ses extraits, avec la possibilité de dicter une réponse et de mettre l’échange en brouillon. La rubrique est remplacée après validation. Si un passage comparé a changé entre-temps, la proposition doit être revue.

Dans le bilan, **Ce que le plan prévoyait** affiche la compétence, l’évaluation et la réutilisation attendue en classe. L’entretien aide à documenter le résultat observé, les aides utilisées et leur effet, puis une éventuelle réutilisation dans une autre activité. Le bilan peut rester partiel lorsqu’une situation n’a pas encore été observée et que l’équipe sait ce qu’elle souhaite poursuivre.

Après validation du bilan, **Préparer l’observation suivante** est accessible dans le récapitulatif du bilan et dans la relecture du PPI. La préparation indique la tâche, les conditions d’aide à comparer et le geste à relever. La proposition de l’IA reste modifiable et peut demander une précision à saisir ou à dicter. Après enregistrement, elle figure dans Word à la rubrique Évaluation. Si le bilan, la compétence ou l’évaluation change, relisez et enregistrez de nouveau la préparation pour l’inclure à l’export.

Après l’essai, **Relever la nouvelle observation** rouvre la préparation dans l’entretien. Décrivez ou dictez la tâche réalisée, les aides utilisées et le geste observé. L’entretien rapproche le nouveau constat du bilan précédent et demande les précisions manquantes. La validation ajoute le relevé au bilan de la priorité et clôt la préparation correspondante.

Dans **Transfert en classe**, **Ce qui est travaillé en ULIS** rappelle la compétence et l’action du dispositif déjà renseignées. L’entretien aide à préparer la reprise de cette stratégie dans une activité de classe, avec le support et le rôle de l’adulte prévus. Dans le bilan, **Relever la réutilisation en classe** distingue les aides à disposition, les aides utilisées et les gestes de l’élève avant ou après une intervention. Vous pouvez dicter l’intervention ou le geste dans le champ correspondant. Le relevé validé figure avec le bilan dans le PPI et dans Word.

Si le point de vue de l’élève est renseigné, **Préparer un essai du support en classe** aide à préciser l’activité, le support et les aides à maintenir. L’entretien propose également un geste ou une trace à relever. Confirmez sa reprise si vous souhaitez compléter une rubrique **Évaluation** encore vide. Le bilan affiche ensuite les conditions prévues pour les rapprocher des aides réellement utilisées.

**À observer plus tard** conserve la réponse partielle et la relance de la rubrique. Dans **Préparer la reprise**, l’enseignant retrouve les précisions recherchées et peut rouvrir chaque rubrique individuellement. Enregistrer le brouillon depuis cet écran pour retrouver les réponses reportées à la prochaine connexion.

**Préparer une demande d’observation** propose un message modifiable à partir de la relance et de la situation préparée. La demande peut être copiée depuis la question ou retrouvée depuis **Entretien à reprendre**. Au retour, choisir le rôle de la personne qui rapporte le fait, saisir ou dicter son observation et utiliser **Ajouter à ma réponse** avant de l’analyser.

Après validation du bilan de la priorité, ouvrir **Préparer la prochaine révision** depuis le récapitulatif. Indiquer une date, choisir le domaine et cocher les éléments à reprendre. La nouvelle ligne garde le bilan qui a motivé la révision comme point de comparaison. Une observation ajoutée à l’ouverture sert de repère pour le prochain bilan.

**Relire avant export** rassemble les observations déjà engagées, les priorités par révision et le bilan annuel. **Renseigner** ouvre une question de l’entretien pour la rubrique choisie. **Modifier** place le curseur dans la cellule correspondante de la trame. Les autres pages restent accessibles depuis la relecture.

Depuis l’entretien, **Relire avant export** conserve les réponses en cours et les observations reportées dans le brouillon. Dans **Entretien à reprendre**, vous pouvez rouvrir une rubrique à l’endroit où vous l’avez laissée, avec ses relances et le contexte de la priorité. **Toutes les pages de la trame** vous permet aussi d’ouvrir les rubriques utiles au dossier, notamment les renseignements, les suivis, l’analyse des difficultés et la grille des BEP.

Pour un champ de date, indiquer le jour, le mois et l’année. L’entretien accepte par exemple « 6 décembre 2026 » et propose `06/12/2026` à confirmer. Les dates historiques déjà complètes s’affichent au même format. Les indications partielles enregistrées antérieurement restent lisibles dans le PPI et dans Word.

La dictée peut utiliser le service vocal du navigateur ou fonctionner sur l’appareil si le navigateur dispose d’un pack français pour la dictée continue. Si une dictée locale devient indisponible, le navigateur peut être choisi explicitement comme autre service vocal. Une demande de micro bloquée peut être annulée dans l’application pour revenir au champ de réponse. L’option **Enregistrer un extrait pour le transcrire** capture jusqu’à 45 secondes. L’extrait peut être écouté et supprimé sur l’appareil. Le son est envoyé à OpenAI après le clic sur **Transcrire avec OpenAI**. L’extrait reste écoutable dans l’écran de saisie pour comparer l’enregistrement à la transcription et corriger le texte avant l’analyse.

**Vérifier le texte transmis à OpenAI** affiche le contenu préparé pour l’analyse du récit, des réponses et du plan. L’application masque les identifiants connus qu’elle reconnaît dans le texte, ainsi que les adresses électroniques et les numéros français au format usuel. Désigner les personnes par leur rôle facilite la conservation de l’attribution des observations. Le masque s’applique au texte utilisé par l’assistant lors de l’analyse.

Pour activer les relances, définir `OPENAI_API_KEY` dans l’environnement serveur (en local, dans `.env.local`), puis redémarrer l’application. Sur Firebase App Hosting, lier ce secret à l’environnement d’exécution du backend. Le modèle par défaut est `gpt-6.1-terra`. La variable serveur `PPI_INTERVIEW_MODEL` accepte un modèle Responses compatible avec les sorties structurées et les points de cache explicites, par exemple `gpt-6.2-sol`.

Pour évaluer un autre modèle avec une clé locale, utiliser `PPI_INTERVIEW_MODEL=gpt-6.2-sol npx tsx scripts/evaluate-ppi-coach.ts --nuances`. Ce test utilise uniquement des situations fictives et mesure aussi le délai de réponse et les réutilisations du préfixe. Les scripts `evaluate-ppi-narrative.ts` et `evaluate-ppi-review.ts` vérifient séparément le récit et la relecture.

Le préfixe mis en cache contient les consignes, le référentiel d’observation et les fiches pédagogiques reformulées dans `src/lib/interview-references.ts`. À chaque ajout de fiche, indiquer le document et sa page. Le contexte de l’élève et ses réponses suivent le point de cache. La requête utilise `store: false`. En revue locale (`NEXT_PUBLIC_PPI_EMULATORS=1`), le parcours fonctionne en saisie guidée sans appel au modèle. La dictée en français dépend de la reconnaissance vocale du navigateur ; en revue locale elle nécessite la reconnaissance sur l’appareil.
