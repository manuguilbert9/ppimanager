/**
 * Test manuel de l'export Word : génère un PPI complet pour un élève fictif.
 * Usage : npx esbuild scripts/test-docx.ts --bundle --platform=node --alias:@=./src --outfile=.tmp-test-docx.js && node .tmp-test-docx.js
 */
import { writeFileSync } from 'fs';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { ulisPages } from '@/lib/ulis-template';
import { generateDocx } from '@/lib/docx-exporter';
import { diagnosticCells } from '@/lib/ppi-diagnostic-criteria';
import { followUpSource } from '@/lib/priority-follow-up';
import type { Student } from '@/types';

const student: Student = {
  id: 'test',
  firstName: 'Lina',
  lastName: 'Martin',
  birthDate: '12/03/2014',
  sex: 'female',
  school: 'IME Les Tilleuls',
  level: 'Cycle 2',
  mdphNotificationTitle: 'Orientation IME',
  mdphNotificationExpiration: '31/08/2027',
  familyContacts: [
    { title: 'Mère', name: 'Mme Martin', phone: '06 12 34 56 78', email: 'martin@example.com', street: '4 rue des Lilas', postalCode: '72000', city: 'Le Mans' },
  ],
  classId: 'c1',
  className: 'UE Papillons',
  teacherName: 'M. Guilbert',
  lastUpdate: '10/06/2026',
  ppiStatus: 'draft',
  avatarUrl: '',
  globalProfile: {
    disabilityNatures: ['Trouble du développement intellectuel'],
    associatedDisorders: ['Troubles attentionnels'],
    hasPAI: false,
    treatments: 'Aucun',
    dailyLifeAutonomy: 'Autonome pour les repas, aide pour l\'habillage fin.',
    communicationSkills: 'Langage oral présent, lexique réduit.',
    schoolHistory: 'Maternelle ordinaire avec AESH, entrée en IME en 2022.\nMaintien en GS.',
    careSupports: 'Orthophonie 2x/semaine, psychomotricité 1x/semaine.',
    schoolingTime: '4 demi-journées en UE, inclusion en arts plastiques.',
    hobbies: ['Animaux', 'Dessin'],
    personalProject: 'Aimerait travailler avec les animaux.',
    parentalProject: 'Famille investie, souhaite le développement de la lecture.',
  },
  strengths: {
    academicSkills: ['Reconnaît les lettres de l\'alphabet', 'Compte jusqu\'à 30'],
    cognitiveStrengths: ['Bonne mémoire visuelle'],
    socialSkills: ['Coopère volontiers en petit groupe'],
    exploitableInterests: ['Les animaux'],
  },
  difficulties: {
    cognitiveDifficulties: ['Mémoire de travail vite saturée'],
    schoolDifficulties: ['Combinatoire non acquise'],
    socioEmotionalDifficulties: ['Se décourage rapidement'],
  },
  needs: {
    pedagogicalAccommodations: ['Besoin de consignes simples et imagées'],
    compensatoryTools: ['Besoin de supports visuels de mémoire'],
  },
  troubleIds: ['tfc', 'tdah'],
  academicLevels: [
    { domain: 'Lecture', level: 'Cycle 2 – début CP', comment: 'Discrimine les syllabes simples.' },
    { domain: 'Nombres et calcul', level: 'Cycle 2 – CP', comment: 'Dénombre jusqu\'à 30.' },
  ],
  observations: {
    cognitif: {
      entries: {
        memoire: { facts: 'Oublie une consigne double dès la 2e étape.', needs: ['Besoin de supports de mémoire (agendas, guides, mémentos...)'] },
        attention: { facts: 'Attention soutenue 10 min le matin, 5 min l\'après-midi.', needs: ['Besoin de durée de travail aménagée (semaine, journée, activité)'] },
      },
      synthesis: 'Fatigabilité cognitive marquée, mémoire de travail limitée : séquencer et étayer.',
    },
    psychoaffectif: {
      entries: {
        'estime-de-soi': { facts: 'Dit « j\'y arrive pas » avant de commencer une tâche nouvelle.', needs: ['Besoin de reconnaissance de ses compétences'] },
      },
    },
  },
  priorityNeeds: [
    { id: '1', label: 'Besoin de supports de mémoire', domain: 'Le fonctionnement cognitif général', rationale: 'Conditionne tous les apprentissages.' },
    { id: '2', label: 'Besoin de reconnaissance de ses compétences', domain: 'Le fonctionnement psychoaffectif', rationale: 'Lève le blocage d\'entrée dans la tâche.' },
  ],
  objectives: [
    {
      id: 'o1',
      title: 'Lire des syllabes simples (consonne-voyelle) en autonomie',
      domain: 'Français – lecture',
      competenceRef: 'Identifier des mots de manière de plus en plus aisée (cycle 2)',
      means: ['Gestes Borel-Maisonny', 'Séances courtes quotidiennes'],
      adaptations: ['Support aéré, une ligne sur deux surlignée'],
      successCriteria: 'Lit 15 syllabes CV sans aide sur 20 présentées.',
      deadline: '15/12/2026',
      status: 'in_progress',
    },
  ],
  evaluationPlan: {
    modalities: 'Évaluation continue au fil des séances.',
    tools: ['Livret de réussite illustré'],
    communication: 'Point mensuel avec la famille.',
  },
  reviews: [
    { id: 'r1', date: '15/11/2026', progress: 'Lit 8 syllabes sur 20.', adjustments: 'Renforcer l\'entraînement quotidien.' },
  ],
};

async function main() {
  // L’ancienne fiche n’a pas de propriété ulis2018.
  const original = JSON.stringify(student);
  const oldXml = await documentXml(await generateDocx(student));
  assert.equal(JSON.stringify(student), original);
  assert.match(oldXml, /Annexe · Rubriques historiques de PPIManager/);
  assert.match(oldXml, /Gestes Borel-Maisonny/);
  assert.match(oldXml, /Mme Martin/);
  assert.doesNotMatch(oldXml, /✓ /);

  const empty: Student = {
    id: 'test-vide', firstName: '', lastName: '', familyContacts: [], classId: '',
    className: '', teacherName: '', lastUpdate: '', ppiStatus: 'draft', avatarUrl: '',
  };
  const blankXml = await documentXml(await generateDocx(empty));
  assert.doesNotMatch(blankXml, /Annexe · Rubriques historiques de PPIManager|✓ /);
  assert.equal((blankXml.match(/<w:sectPr>/g) || []).length, 22);
  assert.equal((blankXml.match(/w:orient="landscape"/g) || []).length, 21);
  assert.doesNotMatch(blankXml, /profils de Van Grunderbeeck|principes de Gelman|Comprendre une consigne orale/);
  assert.doesNotMatch(blankXml, /Point de vue de l’élève et regards croisés/);
  let offset = -1;
  for (const page of ulisPages) {
    const encoded = page.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/'/g, '&apos;').replace(/"/g, '&quot;');
    const index = blankXml.indexOf('>' + encoded + '</w:t>', offset + 1);
    assert.ok(index > offset, 'Rubrique absente ou mal ordonnée : ' + page.title);
    offset = index;
  }
  const criterion = ulisPages.find(page => page.page === 17)!.tables[0].rows[0].cells[0];
  const selected = criterion.options![1];
  const revised = { ...empty, ulisPriorityDomains: { revision2_plan_1_1: 'Lecture' },
    ulisRevisionOrigins: { revision2: { fromLineKey: 'revision1_plan_1_1', domain: 'Lecture', rationale: 'La consultation de la fiche reste à vérifier.' } }, ulis2018: {
    revision1_date: '2030-04-12', revision2_date: '22/06/2030', bilanDate: 'le 23 juin 2030',
    entreeUlis: 'printemps 2024',
    revision1_plan_1_1: 'Premier BEP fictif', revision2_plan_1_1: 'Deuxième BEP fictif',
    revision2_regards_1_1: 'L’élève désigne la photo de l’étape à venir.',
    revision2_regards_1_2: 'En classe, selon l’AESH, elle reprend après un rappel.',
  } };
  const revisedBefore = JSON.stringify(revised);
  const revisionXml = await documentXml(await generateDocx(revised));
  assert.equal(JSON.stringify(revised), revisedBefore);
  for (const value of ['12/04/2030', '22/06/2030', '23/06/2030', 'printemps 2024', 'Premier BEP fictif', 'Deuxième BEP fictif']) {
    assert.ok(revisionXml.includes(value), value);
  }
  assert.ok(revisionXml.indexOf('Premier BEP fictif') < revisionXml.indexOf('Deuxième BEP fictif'));
  assert.match(revisionXml, /Révision 2/);
  assert.match(revisionXml, /Motif de la révision/);
  assert.match(revisionXml, /La consultation de la fiche reste à vérifier/);
  assert.match(revisionXml, /Projet · ligne 1 · Lecture/);
  assert.match(revisionXml, /Révision 2 · Point de vue de l’élève et regards croisés/);
  assert.match(revisionXml, /L’élève désigne la photo de l’étape à venir/);
  assert.match(revisionXml, /selon l’AESH, elle reprend après un rappel/);
  const followUpLine = 'revision2_plan_1_1';
  const withReview = { ...revised, ulis2018: { ...revised.ulis2018, revision2_plan_1_6: 'Reprend après un rappel de l’AESH.' } };
  const planned = { ...withReview, ulisPriorityFollowUps: { [followUpLine]: {
    task: 'Faire lire un nouveau protocole.', comparison: 'Garder visible la fiche.', record: 'Noter la reprise de la lecture.',
    source: followUpSource(withReview, followUpLine)!,
  } } };
  const plannedXml = await documentXml(await generateDocx(planned));
  assert.match(plannedXml, /Observation suivante à préparer/);
  assert.match(plannedXml, /Faire lire un nouveau protocole/);
  const changedReview = { ...planned, ulis2018: { ...planned.ulis2018, revision2_plan_1_6: 'Reprend après deux rappels.' } };
  assert.doesNotMatch(await documentXml(await generateDocx(changedReview)), /Faire lire un nouveau protocole/);
  assert.match(blankXml, />Photo<\/w:t>/);
  const reading = diagnosticCells('readingProfile');
  const comprehension = diagnosticCells('readingComprehension');
  const counting = diagnosticCells('countOneToOne');
  const cardinality = diagnosticCells('countCardinality');
  const abstraction = diagnosticCells('countAbstraction');
  const stableOrder = diagnosticCells('countStableOrder');
  const oralInstruction = diagnosticCells('oralInstructionSequence');
  const readingObservation = 'Elle s’appuie sur l’image et poursuit sans relire.';
  const countingObservation = 'Elle compte chaque jeton une fois après les avoir déplacés.';
  const testStudent = { ...student, ulis2018: { [criterion.key]: selected,
    [reading.position.key]: reading.position.options[1], [reading.observation.key]: readingObservation,
    [comprehension.position.key]: 'Réponse plus précise quand l’adulte lit',
    [comprehension.observation.key]: 'Après la lecture de l’adulte, elle ordonne les trois images.',
    [counting.position.key]: counting.position.options[1], [counting.observation.key]: countingObservation,
    [cardinality.position.key]: 'À observer', [cardinality.observation.key]: 'Elle a récité la suite en pointant les jetons.',
    [abstraction.observation.key]: 'Elle sépare les boutons et les cubes sur la table.',
    [stableOrder.position.key]: 'Repéré dans cette situation',
    [oralInstruction.position.key]: oralInstruction.position.options[1],
    [oralInstruction.observation.key]: 'Elle prend le bol puis le fouet lorsque les deux étapes restent visibles.',
  }, ulisDiagnosticPreparations: { countOrderIrrelevance: {
    task: 'Essayer de partir du bouton vert.', comparison: 'Garder exactement les mêmes objets.', record: 'Noter les deux totaux.',
  } } };
  const blob = await generateDocx(testStudent);
  const xml = await documentXml(blob);
  assert.match(xml, /✓ /);
  assert.ok(xml.includes('✓ ' + selected));
  assert.equal((xml.match(/✓ /g) || []).length, 1);
  assert.match(xml, /Lina/);
  assert.match(xml, /<w:tblHeader/);
  assert.match(xml, /Annexe · Rubriques historiques de PPIManager/);
  for (const value of ['profils de Van Grunderbeeck', 'principes de Gelman et Gallistel', 'Comprendre une consigne orale',
    'Étapes disponibles pendant l’action', 'Elle prend le bol puis le fouet lorsque les deux étapes restent visibles.',
    'Compréhension quand l’élève ou l’adulte lit', 'Réponse plus précise quand l’adulte lit', 'Après la lecture de l’adulte, elle ordonne les trois images.',
    reading.position.options[1], counting.position.options[1], readingObservation, countingObservation]) {
    assert.ok(xml.includes(value), value);
  }
  const countRows = (xml.match(/<w:tr>[\s\S]*?<\/w:tr>/g) ?? []);
  const row = (label: string) => countRows.find(content => content.includes(label)) ?? '';
  assert.match(row('Cardinalité'), /À observer[\s\S]*Elle a récité la suite/);
  assert.match(row('Abstraction'), /Positionnement à préciser[\s\S]*Elle sépare les boutons/);
  assert.match(row('Ordre stable des mots-nombres'), /Repéré dans cette situation[\s\S]*Observation à compléter/);
  assert.doesNotMatch(xml, /Essayer de partir du bouton vert/);
  const buffer = Buffer.from(await blob.arrayBuffer());
  writeFileSync('test-ppi.docx', buffer);
  console.log('OK — 22 sections, orientations, historique, fiche vierge, positionnement et export fictif.', buffer.length, 'octets');
}

async function documentXml(blob: Blob) {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  return zip.file('word/document.xml')!.async('string');
}

main().catch((e) => {
  console.error('ÉCHEC :', e);
  process.exit(1);
});
