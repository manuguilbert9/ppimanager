import assert from 'node:assert/strict';
import { audioExtension, MAX_DICTATION_BYTES } from '../src/lib/interview-audio';
import { groundedReviewSignals, reviewInput } from '../src/ai/interview/review-plan';
import { extractReviewFields, hasReviewPair, reviewFieldLimit } from '../src/lib/interview-review';
import { interviewInput, requestBody, parseCoachResponse, followUpRequestBody, parseFollowUpResponse, priorityComparisonRequestBody, parsePriorityComparison, nextRevisionRequestBody, parseNextRevisionAdvice, revisionPlanRequestBody, parseRevisionPlanReply, diagnosticNarrativeRequestBody, parseDiagnosticNarrative } from '../src/ai/interview/coach';
import { diagnosticNarrativeInputSchema } from '../src/lib/interview-narrative';
import { nextRevisionAnalysisSchema } from '../src/lib/interview-next-revision';
import { revisionPlanAnalysisSchema, revisionPlanDraftSchema, type RevisionPlanReply } from '../src/lib/interview-revision-plan';
import { priorityComparisonSchema, priorityDomainEvidence } from '../src/lib/interview-priority-comparison';
import { annualReviewSources, annualReviewSteps, diagnosticObservationsForPlan, domainDiagnosticSteps, interviewDomains, isStepFilled,
  observationsToReuse, pedagogicalContext, planContext, previousRevisionContext, priorityPerspectiveSteps, priorityReviewPlan,
  prioritySteps, projectLines, recommendedLineIndex, reviewSteps, rowSteps, stepSummary, transferSourceForPlan } from '../src/lib/ppi-interview';
import { annualPriorityReviewExcerpt, annualReviewFields, annualReviewLabels, defaultAnnualReviewSources } from '../src/lib/interview-annual-review';
import { historicalImportRequestBody, historicalImportSchema, parseHistoricalImport } from '../src/ai/interview/historical-import';
import { interviewTextMask } from '../src/lib/interview-privacy';
import { diagnosticCells, diagnosticCriteria, diagnosticCriterionIds, diagnosticIntervention, diagnosticSections } from '../src/lib/ppi-diagnostic-criteria';
import { findUlisCell, getUlisTables, InvalidUlisDate, isUlisCellKey, isUlisDateKey, prepareUlisChanges, priorityLineForPerspective, readUlisCell, ulisPages, withUlisChanges } from '../src/lib/ulis-template';
import { completeInterviewExtras, interviewDraftSchema, questionDraftSchema, type InterviewDraft } from '../src/lib/interview-draft';
import { initialCompleteInterviewChoice } from '../src/lib/interview-complete';
import { formatPupilExpression, newPupilExpression, pupilExpressionExcerpt, pupilExpressionSchema } from '../src/lib/interview-perspectives';
import { draftStepsForReview, hasQuestionWork, interviewDraftQuestions, isInterviewDraftComplete, plannedObservationForStep, resolveInterviewPath } from '../src/lib/interview-draft-path';
import { followUpObservationLabel, followUpObservationQuestion, followUpSource } from '../src/lib/priority-follow-up';
import { nextObservations } from '../src/lib/ppi-next-observations';
import { attributedObservation, canRequestObservation, observationRequestDraftSchema, observationRequestMessage } from '../src/lib/interview-observation-request';
import { diagnosticPreparationExamples, diagnosticPreparationSchema, readDiagnosticPreparation } from '../src/lib/diagnostic-observation-preparation';
import { diagnosticObservationExcerpt, diagnosticTrialsSchema, formatDiagnosticTrials, newDiagnosticTrials, type DiagnosticTrialDrafts } from '../src/lib/diagnostic-trials';
import { classroomEvidenceFromDraft, classroomHistoryHeading, classroomReviewExcerpt, formatClassroomEvidence, formatCountingAssessment,
  newClassroomEvidenceDraft, newClassroomObservation, pendingClassroomReview } from '../src/lib/interview-transfer';
import { prepareUlisRevision, ulisRevisionDate, withUlisRevision } from '../src/lib/ulis-revision';
import { normalizeSchoolDate } from '../src/lib/school-date';
import { groundedProposals, narrativeRequestBody, type NarrativeInput } from '../src/ai/interview/narrative';
import { referencesFor } from '../src/lib/interview-references';
import type { Student } from '../src/types';

const student: Student = {
  id: 'test', firstName: 'Alex', lastName: 'Exemple', familyContacts: [],
  school: 'École fictive', classId: '', className: '', teacherName: '', lastUpdate: '', ppiStatus: 'draft', avatarUrl: '',
  ulis2018: { revision3_date: '2026-12-01', pai: 'renseignement privé' },
};
const lines = projectLines(student);
assert.equal(lines.length, 6);
const reading = interviewDomains.find(d => d.title === 'Lecture')!;
const counting = interviewDomains.find(d => d.title === 'Nombres et calcul')!;
const completeChoice = {
  ...initialCompleteInterviewChoice(student),
  domains: interviewDomains.map(domain => domain.title),
  priorities: [{ lineKey: 'revision3_plan_1_1', domain: reading.title }, { lineKey: 'revision3_plan_2_1', domain: counting.title }],
  extras: [...completeInterviewExtras],
  includeReview: true,
};
const completePath = resolveInterviewPath(student, completeChoice)!;
const completeKeys = completePath.steps.map(step => step.cell.key);
assert.equal(completeKeys.length, new Set(completeKeys).size);
assert.ok(completeKeys.length > 100);
assert.equal(completePath.steps.filter(step => step.cell.key === 'revision3_date').length, 1);
for (const key of ['birthDate', 'pai', 'suivis_1_2', 'bilanDate', 'edt1_annee', 'informer_1_1',
  'revision3_plan_1_5', 'revision3_plan_2_6', 'analyse_2_4']) {
  assert.ok(completeKeys.includes(key), key);
}
assert.ok(completePath.steps.some(step => step.criterion === 'readingProfile'));
assert.ok(completePath.steps.some(step => step.criterion === 'countCardinality'));
assert.ok(!completeKeys.includes('revision3_plan_3_1'));
assert.ok(isStepFilled(student, completePath.steps.find(step => step.cell.key === 'school')!));
const completeDraft = interviewDraftSchema.parse({
  version: 1, revision: '7c9f39fa-f3f8-44b3-b72c-d09875eec835', choice: completeChoice, deferred: completeKeys.slice(0, 110),
  state: { stage: 'questions', narrative: '', question: { key: counting.difficulty.key,
    draft: { answer: 'Il recompte les jetons.', followUp: 'Quel nombre dit-il ?', teaching: '', history: [], proposal: null } } },
});
assert.ok(draftStepsForReview(student, completeDraft).some(step => step.key === counting.difficulty.key
  && step.label.includes('Nombres et calcul') && step.question === 'Quel nombre dit-il ?'));
assert.equal(isInterviewDraftComplete(student, completeDraft), false);
const noReviewPath = resolveInterviewPath(student, { ...completeChoice, includeReview: false })!;
assert.ok(!noReviewPath.steps.some(step => step.priorityReview || step.cell.key === 'bilanDate'));
const comparisonReadingCells = diagnosticCells('readingProfile');
const cardinalityCells = diagnosticCells('countCardinality');
const comparisonDomains = priorityDomainEvidence(withUlisChanges(student, {
  [reading.success.key]: 'En classe, Alex lit des mots connus avec un guide-ligne.',
  [comparisonReadingCells.position.key]: 'Stratégies articulées dans les tâches observées',
  [comparisonReadingCells.observation.key]: 'Il relit le mot entier pour vérifier la fin de la phrase.',
  [counting.difficulty.key]: 'Sur cinq bouchons, il recommence le comptage lorsque l’on demande le total.',
  [cardinalityCells.position.key]: 'À observer',
  [cardinalityCells.observation.key]: 'La semaine prochaine, vérifier une collection de cubes.',
}));
assert.deepEqual(comparisonDomains.map(domain => domain.domain), ['Lecture', 'Nombres et calcul']);
assert.equal(comparisonDomains[0].observations.length, 2);
assert.equal(comparisonDomains[1].observations.length, 1);
const comparisonInput = priorityComparisonSchema.parse({ domains: comparisonDomains.map(domain => ({
  ...domain, observations: domain.observations.map(row => ({ ...row, text: interviewTextMask(student)(row.text) })),
})), context: 'En atelier, il devra donner un nombre précis de bouchons.' });
assert.equal(priorityComparisonSchema.safeParse({ ...comparisonInput, domains: [comparisonDomains[0], comparisonDomains[0]] }).success, false);
const comparisonBody = priorityComparisonRequestBody('model-test', comparisonInput);
assert.equal(comparisonBody.store, false);
assert.doesNotMatch(comparisonBody.input[1].content as string, /Alex|École fictive|semaine prochaine|renseignement privé/);
const comparisonReply = { preferredDomain: counting.title, reason: 'Travailler la quantité totale pendant l’atelier.',
  question: '', evidence: ['lit des mots connus avec un guide-ligne', 'il recommence le comptage lorsque l’on demande le total.'] };
const comparisonResponse = (reply: typeof comparisonReply) => ({ status: 'completed',
  output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(reply) }] }] });
assert.deepEqual(parsePriorityComparison(comparisonResponse(comparisonReply), comparisonInput), comparisonReply);
assert.throws(() => parsePriorityComparison(comparisonResponse({ ...comparisonReply, evidence: [...comparisonReply.evidence].reverse() }), comparisonInput));
assert.throws(() => parsePriorityComparison(comparisonResponse({ ...comparisonReply, preferredDomain: 'Écriture' }), comparisonInput));
assert.throws(() => parsePriorityComparison(comparisonResponse({ ...comparisonReply, preferredDomain: '', question: '' }), comparisonInput));
const steps = prioritySteps(reading, lines[5].cells);
const perspectives = priorityPerspectiveSteps(lines[5].cells[0].key);
assert.deepEqual(perspectives.map(step => step.cell.key), ['revision3_regards_3_1', 'revision3_regards_3_2']);
assert.equal(priorityLineForPerspective(perspectives[0].cell.key), lines[5].cells[0].key);
assert.ok(steps.findIndex(s => s.perspective === 'student') < steps.findIndex(s => s.planField === 'need'));
assert.ok(perspectives.every(step => step.optional && isUlisCellKey(step.cell.key)));
assert.equal(isUlisCellKey('revision3_regards_4_1'), false);
const firstPerspective = priorityPerspectiveSteps(lines[0].cells[0].key)[0].cell.key;
const readingDraft: InterviewDraft = {
  version: 1, revision: crypto.randomUUID(), choice: { mode: 'priority', lineKey: lines[5].cells[0].key, domain: reading.title },
  deferred: [reading.difficulty.key, firstPerspective],
  state: { stage: 'questions', narrative: '', question: null, reportedQuestions: [{
    key: reading.difficulty.key, draft: { answer: '', history: [], teaching: 'Relever le mot écrit.',
      followUp: 'Quel mot écrit fait hésiter l’élève ?', proposal: null },
  }] },
};
assert.deepEqual(draftStepsForReview(student, readingDraft), [{
  key: reading.difficulty.key, label: 'Obstacle observé', question: 'Quel mot écrit fait hésiter l’élève ?', deferred: true, hasProposal: false,
  canRequest: true, hasRequest: false,
}]);
assert.equal(canRequestObservation(steps.find(step => step.label === 'Besoin prioritaire')!), false);
assert.equal(canRequestObservation(steps[0]), true);
const askColleague = observationRequestMessage({ question: 'Que fait l’élève ?', followUp: 'Quel mot écrit fait hésiter l’élève ?',
  preparation: { task: 'Lecture à voix haute d’une consigne de sciences.', comparison: 'Relever avec ou sans rappel.',
    record: 'Repérer les mots et les actions.' },
});
assert.match(askColleague, /consigne de sciences/);
assert.match(askColleague, /Quel mot écrit fait hésiter l’élève/);
assert.match(askColleague, /avec ou sans rappel/);
assert.doesNotMatch(askColleague, /Repérer les mots et les actions/);
assert.equal(attributedObservation('aesh', ' Elle montre le mot. '), 'L’AESH rapporte l’observation suivante.\nElle montre le mot.');
assert.equal(attributedObservation('family', ' À la maison, elle montre le bol. '),
  'Un membre de la famille rapporte l’observation suivante.\nÀ la maison, elle montre le bol.');
assert.equal(observationRequestDraftSchema.parse({ role: 'family', note: 'Retour à garder dans le brouillon.' }).role, 'family');
assert.equal(observationRequestDraftSchema.safeParse({ role: 'inconnu' }).success, false);
assert.equal(observationRequestDraftSchema.safeParse({ message: askColleague, role: 'aesh' }).success, true);
assert.deepEqual(draftStepsForReview(withUlisChanges(student, { [reading.difficulty.key]: 'Observation complétée.' }), readingDraft), []);
assert.deepEqual(draftStepsForReview(student, { ...readingDraft,
  choice: { mode: 'priority', domain: reading.title, lineKey: 'revision9_plan_1_1' },
}), []);
const studentWithPerspectiveOnly = withUlisChanges(student, { [firstPerspective]: 'En classe, désigne la fiche quand on lui propose deux aides.' });
assert.equal(projectLines(studentWithPerspectiveOnly)[0].inProgress, true);
assert.match(pedagogicalContext(studentWithPerspectiveOnly, priorityPerspectiveSteps(lines[0].cells[0].key)), /désigne la fiche/);
assert.doesNotMatch(pedagogicalContext(studentWithPerspectiveOnly, perspectives), /désigne la fiche/);
assert.ok(steps.some(s => s.cell.key === 'revision3_plan_3_5'));
assert.ok(steps.some(s => s.cell.key === 'revision3_date'));
assert.equal(steps[0].cell.key, reading.success.key);
assert.equal(steps.find(s => s.label === 'Hypothèse à vérifier')?.cell.key, 'analyse_2_3');
assert.ok(interviewDomains.every(domain => prioritySteps(domain, lines[0].cells).some(
  s => s.optional && isUlisCellKey(s.cell.key),
)));
assert.ok(referencesFor('Lecture', 'Obstacle observé').some(r => r.title === 'Décodage et compréhension'));
assert.ok(referencesFor('Lecture', 'Hypothèse à vérifier').some(r => r.source.includes('Bruno Egron')));
assert.ok(referencesFor('Lecture', 'Transfert en classe').some(r => r.source.includes('Céline Ryckebusch')));
for (const step of [...steps, ...reviewSteps(lines[5].cells)]) assert.ok(isUlisCellKey(step.cell.key));
for (const page of ulisPages) for (const table of page.tables) table.rows.forEach((row, i) => {
  const targets = rowSteps(page.page, table, i);
  assert.deepEqual(targets.flatMap(s => s.positionCell ? [s.positionCell.key, s.cell.key] : [s.cell.key]), row.cells.map(c => c.key));
  if (page.page < 4) assert.ok(targets.every(s => s.direct));
});
for (const page of ulisPages) for (const table of getUlisTables(page, student)) table.rows.forEach((row, index) => {
  for (const step of rowSteps(page.page, table, index)) {
    const path = resolveInterviewPath(student, { mode: 'row', pageNumber: page.page, rowKey: row.cells[0].key, cellKey: step.cell.key });
    assert.ok(path?.steps.some(candidate => candidate.cell.key === step.cell.key), step.cell.key);
  }
});
const updated = withUlisChanges(student, { [reading.success.key]: 'Alex lit une phrase.' });
const context = interviewTextMask(updated)(pedagogicalContext(updated, steps));
assert.match(context, /lit une phrase/);
assert.doesNotMatch(context, /Alex|École fictive|renseignement privé/);
const fictitiousIdentity: Student = {
  ...student, firstName: 'Léa-Rose', lastName: 'D’Aubigné', teacherName: 'AESH Émilie Noiret', birthDate: '2009-08-03',
  familyContacts: [{ title: 'Parent', name: 'Mme Jeanne Blanc', street: '34 avenue des Tilleuls' }],
  ulis2018: { referentAse: 'M. François Pelletier', suivis_1_1: 'Dr Nathalie Garel',
    pere: 'M. Benoît Martin', mere: 'non renseigné', adressePere: '64 rue des Écoles' },
};
const mask = interviewTextMask(fictitiousIdentity);
assert.equal(mask("Lea Rose D'Aubigne lit deux mots. L’AESH Émilie dit qu’elle s’arrête au mot « farine »."),
  '… … lit deux mots. L’AESH … dit qu’elle s’arrête au mot « farine ».');
assert.equal(mask('Léa–Rose arrive à Ecole fictive. M. Francois Pelletier et Dr Nathalie Garel sont cités.'),
  '… arrive à …. … et … sont cités.');
assert.equal(mask('L’AESH Émilie Noiret montre le tableau blanc. Mme Jeanne Blanc observe la même tâche.'),
  'L’AESH … montre le tableau blanc. … observe la même tâche.');
assert.equal(mask('M. Benoit Martin, 64 rue des Ecoles et 34 avenue des Tilleuls.'), '…, … et ….');
assert.equal(mask('Courriel élodie+classe@exemple.invalid, +33 (0)6 00 00 00 00, 07.11.11.11.11 ; née le 3 aout 2009.'),
  'Courriel …, …, … ; née le ….');
assert.equal(mask('Le 03-08-2009, le 3/8/2009, le 2009-08-03. Le 03/08/2026, elle a pointé 5 jetons sur 6.'),
  'Le …, le …, le …. Le 03/08/2026, elle a pointé 5 jetons sur 6.');
assert.equal(mask('Le 7 décembre, lecture du mot « farine » avec l’AESH. Le résultat est non renseigné.'),
  'Le 7 décembre, lecture du mot « farine » avec l’AESH. Le résultat est non renseigné.');
assert.equal(mask(mask('D’Aubigné a lu deux mots. 0600000000.')), '… a lu deux mots. ….');
const input = { topic: 'Lecture', label: 'Obstacle', question: 'Dans quelle tâche ?', guidance: '', context,
  turns: [{ question: 'Dans quelle tâche ?', answer: 'Réponse A' }] };
const first = requestBody('gpt-6.1-terra', input);
const followUpRequest = followUpRequestBody('gpt-6.1-terra', { review: 'Fait fictif en lecture.', objective: '', assessment: '' });
assert.deepEqual(followUpRequest.input[0], first.input[0]);
assert.doesNotMatch(JSON.stringify(followUpRequest.input[0]), /Fait fictif en lecture/);
const incompleteFollowUp = { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text',
  text: JSON.stringify({ question: 'Dans quelle tâche ?', task: '', comparison: '', record: '' }),
}] }] };
assert.deepEqual(parseFollowUpResponse(incompleteFollowUp), { question: 'Dans quelle tâche ?' });
const next = requestBody('gpt-6.1-terra', { ...input, turns: [{ ...input.turns[0], answer: 'Réponse B' }] });
assert.equal(interviewInput.safeParse({ ...input, perspective: 'adults' }).success, true);
assert.equal(interviewInput.safeParse({ ...input, perspective: 'unknown' }).success, false);
const proposedChoice = {
  ...newPupilExpression(), task: 'En cuisine, lecture de la recette.', prompt: 'Choix entre la liste et la photo.',
  mode: 'image' as const, response: 'Elle désigne la photo du fouet.', use: 'En classe, l’AESH rapporte un usage de la liste après rappel.',
};
assert.equal(pupilExpressionSchema.safeParse(newPupilExpression()).success, false);
assert.match(formatPupilExpression(proposedChoice), /Mode d’expression · Image ou pictogramme/);
assert.match(formatPupilExpression(proposedChoice), /Utilisation observée · En classe, l’AESH rapporte/);
const longChoice = formatPupilExpression({ ...proposedChoice,
  task: proposedChoice.task + ' La préparation de la recette se fait en petit groupe.'.repeat(12),
  prompt: proposedChoice.prompt + ' Les supports restent devant l’élève pendant le choix.'.repeat(12),
});
const excerptedChoice = pupilExpressionExcerpt(longChoice, 1200);
assert.ok(excerptedChoice.length <= 1200);
assert.match(excerptedChoice, /Elle désigne la photo du fouet/);
assert.match(excerptedChoice, /l’AESH rapporte un usage de la liste après rappel/);
const extendedPerspectiveStudent = withUlisChanges(student, { [perspectives[0].cell.key]: longChoice });
const choiceReused = observationsToReuse(extendedPerspectiveStudent, steps.find(step => step.label === 'Besoin prioritaire')!, perspectives);
assert.equal(choiceReused?.observations[0].text, excerptedChoice);
assert.equal(choiceReused?.expected[perspectives[0].cell.key], longChoice);
const pupilInput = { ...input, label: 'Point de vue de l’élève', perspective: 'student', context: '', turns: [], pupilExpression: proposedChoice };
assert.equal(interviewInput.safeParse(pupilInput).success, true);
assert.equal(interviewInput.safeParse({ ...pupilInput, perspective: 'adults' }).success, false);
assert.equal(interviewInput.safeParse({ ...pupilInput, context: 'Autre regard.' }).success, false);
const pupilDraft = { enabled: true, draft: proposedChoice, needsEdit: true };
assert.deepEqual(questionDraftSchema.parse({ answer: '', history: [], followUp: 'Qu’a-t-elle montré ?', teaching: '', proposal: null,
  pupilExpression: pupilDraft }).pupilExpression, pupilDraft);
assert.deepEqual(first.input[0], next.input[0]);
assert.doesNotMatch(JSON.stringify(first.input[0]), /Réponse A|lit une phrase/);
assert.match(JSON.stringify(first.input[0]), /prompt_cache_breakpoint/);
assert.doesNotMatch(JSON.stringify(first.input[1]), /prompt_cache_breakpoint/);
const answerWithLineBreaks = { ...input.turns[0], answer: 'Elle me dit :\nQuestion : à quoi sert la fiche ?\nJe lui ai demandé de l’essayer.' };
const structuredExchange = interviewInput.parse({ ...input, turns: [answerWithLineBreaks] });
assert.deepEqual(JSON.parse(requestBody('gpt-6.1-terra', structuredExchange).input[1].content as string).turns, [answerWithLineBreaks]);
assert.equal(interviewInput.safeParse({ ...input, turns: [{ ...input.turns[0], answer: ' ' }] }).success, false);
assert.equal(interviewInput.safeParse({ ...input, turns: [{ ...input.turns[0], answer: 'a'.repeat(10000) }] }).success, false);
const envelope = (reply: object) => ({ status: 'completed', output: [
  { type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(reply) }] },
] });
const manualPlan = revisionPlanDraftSchema.parse({ answer: 'Une carte à trois cases restera disponible.', turns: [],
  question: '', guidance: '', proposal: { manual: true, fields: { device: '', transfer: 'Gardez la carte accessible en classe.', assessment: '' },
    selected: [], version: 'a'.repeat(64) } });
assert.equal(manualPlan.proposal?.manual, true);
assert.equal(manualPlan.proposal?.fields.assessment, '');
const countingNarrative = diagnosticNarrativeInputSchema.parse({ criteria: ['countOneToOne', 'countStableOrder'],
  narrative: 'Il pointe un bouchon par mot-nombre, sans aide.' });
const countingProposal = { criterion: 'countOneToOne', position: 'Repéré dans cette situation',
  text: 'Il associe un bouchon à chaque mot-nombre.', evidence: [countingNarrative.narrative] };
const countingProposalRequest = diagnosticNarrativeRequestBody('gpt-6.1-terra', countingNarrative);
assert.deepEqual(countingProposalRequest.input[0], first.input[0]);
assert.equal(countingProposalRequest.store, false);
assert.deepEqual(parseDiagnosticNarrative(envelope({ proposals: [countingProposal] }), countingNarrative), [countingProposal]);
for (const proposals of [[countingProposal, countingProposal], [{ ...countingProposal, criterion: 'countCardinality' }],
  [{ ...countingProposal, position: 'À observer' }], [{ ...countingProposal, evidence: ['Il donne les cinq bouchons.'] }]]) {
  assert.deepEqual(parseDiagnosticNarrative(envelope({ proposals }), countingNarrative), []);
}
assert.ok(interviewDraftSchema.safeParse({ version: 1, revision: crypto.randomUUID(),
  choice: { mode: 'diagnostic', domain: 'Nombres et calcul' }, deferred: [],
  state: { stage: 'narrative', draft: { text: countingNarrative.narrative, proposals: [{ ...countingProposal, selected: true }] } },
}).success);
const pupilReadingQuote = 'Après sa lecture, il inverse les deux dernières images.';
const adultReadingQuote = 'Après la lecture de l’adulte, il remet les trois images dans l’ordre.';
const readingNarrativeInput = diagnosticNarrativeInputSchema.parse({ criteria: ['readingProfile', 'readingComprehension'],
  narrative: `${pupilReadingQuote} ${adultReadingQuote}` });
const comprehensionProposal = { criterion: 'readingComprehension', position: 'Réponse plus précise quand l’adulte lit',
  text: 'Il ordonne les images après lecture par l’adulte.', evidence: [pupilReadingQuote, adultReadingQuote] };
assert.deepEqual(parseDiagnosticNarrative(envelope({ proposals: [comprehensionProposal] }), readingNarrativeInput), [comprehensionProposal]);
const fragmentWithInitial = { ...comprehensionProposal,
  evidence: [pupilReadingQuote, 'Il remet les trois images dans l’ordre.'] };
assert.deepEqual(parseDiagnosticNarrative(envelope({ proposals: [fragmentWithInitial] }), readingNarrativeInput),
  [{ ...comprehensionProposal, evidence: [pupilReadingQuote, 'il remet les trois images dans l’ordre.'] }]);
for (const proposal of [{ ...comprehensionProposal, evidence: [pupilReadingQuote, pupilReadingQuote] },
  { ...comprehensionProposal, criterion: 'readingProfile' }]) {
  assert.deepEqual(parseDiagnosticNarrative(envelope({ proposals: [proposal] }), readingNarrativeInput), []);
}
assert.equal(diagnosticNarrativeInputSchema.safeParse({ ...readingNarrativeInput, criteria: ['readingProfile', 'countOneToOne'] }).success, false);
const readingQuestion = { key: 'readingComprehension_observation',
  draft: { answer: 'Il inverse les deux dernières images.', followUp: 'Et après la lecture par l’adulte ?', teaching: '', history: [], proposal: null } };
const updatedReadingNarrative = interviewDraftSchema.parse({ version: 1, revision: crypto.randomUUID(),
  choice: { mode: 'diagnostic', domain: 'Lecture' }, deferred: [],
  state: { stage: 'narrative', draft: { text: readingNarrativeInput.narrative, proposals: null },
    previousNarrative: pupilReadingQuote, reportedQuestions: [readingQuestion] },
});
assert.deepEqual(interviewDraftQuestions(updatedReadingNarrative), [readingQuestion]);
const profileOnly = withUlisChanges(student, { readingProfile_observation: 'Deux finales devinées sans vérification.',
  readingProfile_position: 'Déchiffrage du début et finale devinée' });
assert.equal(isInterviewDraftComplete(profileOnly, updatedReadingNarrative), false);
const readingConsidered = withUlisChanges(profileOnly, { readingComprehension_observation: 'L’essai avec lecture de l’adulte reste à recueillir.',
  readingComprehension_position: 'À observer' });
assert.equal(isInterviewDraftComplete(readingConsidered, updatedReadingNarrative), true);
assert.ok(nextObservations(readingConsidered).some(item => item.key === 'readingComprehension_observation'));
const clarify = { decision: 'clarify', teaching: 'Décrivez un geste visible.', question: 'Que fait l’élève ?', proposal: '' };
assert.deepEqual(parseCoachResponse(envelope(clarify)), clarify);
assert.throws(() => parseCoachResponse(envelope({ ...clarify, proposal: 'Observation inventée' })));
assert.throws(() => parseCoachResponse(envelope({ ...clarify, question: '' })));
assert.throws(() => parseCoachResponse({ status: 'incomplete', output: [] }));
assert.deepEqual(steps.filter(step => step.criterion).map(step => step.criterion), ['readingProfile', 'readingComprehension']);
const math = interviewDomains.find(domain => domain.title === 'Nombres et calcul')!;
assert.deepEqual(prioritySteps(math, lines[0].cells).filter(step => step.criterion).map(step => step.criterion),
  diagnosticSections.find(section => section.domain === math.title)?.ids);
const oral = interviewDomains.find(domain => domain.title === 'Langage oral')!;
assert.deepEqual(prioritySteps(oral, lines[0].cells).filter(step => step.criterion).map(step => step.criterion),
  ['oralInstructionWords', 'oralInstructionGoal', 'oralInstructionStart', 'oralInstructionSequence']);
const oralFields = diagnosticCells('oralInstructionSequence');
assert.deepEqual(Object.keys(diagnosticPreparationExamples), [...diagnosticCriterionIds]);
assert.ok(Object.values(diagnosticPreparationExamples).every(example => diagnosticPreparationSchema.safeParse(example).success));
assert.equal(readDiagnosticPreparation({ ...diagnosticPreparationExamples.countCardinality, task: ' ' }), undefined);
assert.equal(readDiagnosticPreparation({ ...diagnosticPreparationExamples.countCardinality, status: 'Repéré' }), undefined);
const oralStudent = withUlisChanges(student, { [oralFields.position.key]: 'Partiel ou avec aide',
  [oralFields.observation.key]: 'Achève les deux étapes quand elles restent visibles.' });
assert.deepEqual(diagnosticObservationsForPlan(oralStudent, 'Lecture'), []);
assert.equal(diagnosticObservationsForPlan(oralStudent, 'Langage oral')[0].criterion, 'oralInstructionSequence');
assert.match(diagnosticIntervention(diagnosticObservationsForPlan(oralStudent, 'Langage oral')[0])?.indicator ?? '', /ordre suivi/);
assert.ok(interviewDraftSchema.safeParse({ version: 1, revision: crypto.randomUUID(),
  choice: { mode: 'diagnostic', domain: 'Langage oral' }, deferred: [], state: { stage: 'questions', narrative: '', question: null },
}).success);
assert.ok(interviewDomains.every(domain => !diagnosticCriterionIds.some(id => diagnosticCriteria[id].label === domain.title)));
const readingStep = domainDiagnosticSteps('Lecture')[0];
const readingCells = diagnosticCells('readingProfile');
const readingPosition = readingCells.position.options[1];
const readingObservation = 'Anticipe deux mots en regardant l’image et poursuit sans relire.';
const partialReading = withUlisChanges(student, { [readingCells.observation.key]: readingObservation });
assert.equal(isStepFilled(partialReading, readingStep), false);
const positionedReading = withUlisChanges(partialReading, { [readingCells.position.key]: readingPosition });
assert.ok(isStepFilled(positionedReading, readingStep));
assert.equal(stepSummary(positionedReading, readingStep), readingPosition + '\n' + readingObservation);
assert.match(pedagogicalContext(positionedReading, steps), /Sens et contexte prédominants/);
assert.deepEqual(diagnosticObservationsForPlan(partialReading, 'Lecture'), []);
const readingForPlan = diagnosticObservationsForPlan(positionedReading, 'Lecture');
assert.deepEqual(readingForPlan, [{ criterion: 'readingProfile', position: readingPosition, observation: readingObservation }]);
assert.deepEqual(diagnosticObservationsForPlan(positionedReading, 'Nombres et calcul'), []);
assert.match(diagnosticIntervention(readingForPlan[0])?.activity ?? '', /lettres et aux sons/);
assert.equal(diagnosticIntervention({ criterion: 'readingProfile', position: 'Profil à préciser' }), undefined);
assert.match(diagnosticIntervention({ criterion: 'countOneToOne', position: 'Partiel ou avec aide' })?.indicator ?? '', /objets omis ou repris/);
assert.equal(diagnosticIntervention({ criterion: 'countOneToOne', position: 'À observer' }), undefined);
assert.equal(diagnosticIntervention({ criterion: 'countCardinality', position: 'Repéré dans cette situation' }), undefined);
const planRequest = requestBody('gpt-6.1-terra', interviewInput.parse({ ...input, diagnosticObservations: readingForPlan }));
assert.deepEqual(planRequest.input[0], first.input[0]);
assert.deepEqual(JSON.parse(planRequest.input[1].content as string).diagnosticObservations, readingForPlan);
assert.doesNotMatch(JSON.stringify(planRequest.input[0]), /Anticipe deux mots en regardant l’image/);
assert.equal(interviewInput.safeParse({ ...input, diagnosticObservations: [{ ...readingForPlan[0], position: 'Partiel ou avec aide' }] }).success, false);
assert.ok(interviewDraftSchema.safeParse({ version: 1, revision: crypto.randomUUID(),
  choice: { mode: 'diagnostic', domain: 'Lecture' }, deferred: [], state: { stage: 'questions', narrative: '',
    question: { key: readingStep.cell.key, draft: { answer: readingObservation, followUp: '', teaching: '', history: [],
      proposal: readingObservation, position: readingPosition, diagnosticBaseline: { observation: '', position: '' } } },
  } }).success);
assert.equal(interviewInput.safeParse({ ...input, criterion: 'logique' }).success, false);
const diagnosticRequest = requestBody('gpt-6.1-terra', { ...input, criterion: 'readingProfile' });
assert.deepEqual(diagnosticRequest.input[0], first.input[0]);
assert.deepEqual(diagnosticRequest.text.format.schema.required, [...first.text.format.schema.required, 'position']);
const trials: DiagnosticTrialDrafts = [
  { task: 'Compter six jetons dispersés.', support: '', observation: 'L’élève compte deux fois le jeton bleu.' },
  { task: 'Compter les mêmes six jetons.', support: 'L’AESH propose une coupelle.', observation: 'L’élève déplace chaque jeton une seule fois.' },
];
const trialsInput = { ...input, context: '', turns: [], criterion: 'countOneToOne' as const, diagnosticTrials: trials };
assert.deepEqual(interviewInput.parse(trialsInput), trialsInput);
assert.equal(interviewInput.safeParse({ ...trialsInput, criterion: undefined }).success, false);
assert.equal(interviewInput.safeParse({ ...trialsInput, context: 'Ancien repère.' }).success, false);
assert.equal(interviewInput.safeParse({ ...trialsInput, diagnosticTrials: newDiagnosticTrials() }).success, false);
assert.equal(diagnosticTrialsSchema.safeParse([trials[0]]).success, false);
assert.equal(diagnosticTrialsSchema.safeParse([{ ...trials[0], observation: 'a'.repeat(1601) }, trials[1]]).success, false);
assert.deepEqual(requestBody('gpt-6.1-terra', trialsInput).input[0], first.input[0]);
assert.match(formatDiagnosticTrials(trials), /Aide non précisée/);
assert.match(formatDiagnosticTrials(trials), /Essai 2\nSituation · Compter les mêmes six jetons/);
const longComparison = formatDiagnosticTrials([{ ...trials[0], observation: trials[0].observation.repeat(36) },
  { ...trials[1], observation: trials[1].observation.repeat(36) }]) + '\n\nSynthèse de la comparaison\nLe déplacement aide au comptage de ces jetons.';
const excerpt = diagnosticObservationExcerpt(longComparison, 1200);
assert.match(excerpt, /Essai 1/);
assert.match(excerpt, /Essai 2/);
assert.match(excerpt, /coupelle/);
assert.match(excerpt, /Le déplacement aide/);
assert.ok(excerpt.length <= 1200);
const readingTrials: DiagnosticTrialDrafts = [{
  task: 'Récit court avec trois événements. '.repeat(15), support: 'Guide-ligne et trois images sans indice donné. '.repeat(10),
  observation: 'Elle inverse les deux dernières images. '.repeat(18),
}, {
  task: 'Nouveau récit court de même difficulté. '.repeat(14), support: 'Trois images et aucun indice donné. '.repeat(12),
  observation: 'Elle ordonne les trois images. '.repeat(18),
}];
assert.ok(diagnosticTrialsSchema.safeParse(readingTrials).success);
const readExcerpt = diagnosticObservationExcerpt(formatDiagnosticTrials(readingTrials, 'readingComprehension'), 1200);
assert.match(readExcerpt, /Texte lu par l’élève[\s\S]*Guide-ligne[\s\S]*Elle inverse les deux dernières images/);
assert.match(readExcerpt, /Texte lu par l’adulte[\s\S]*Trois images et aucun indice[\s\S]*Elle ordonne les trois images/);
assert.ok(readExcerpt.length <= 1200);
const readingComparisonCells = diagnosticCells('readingComprehension');
const withComprehension = withUlisChanges(student, {
  [readingComparisonCells.position.key]: 'Réponse plus précise quand l’adulte lit',
  [readingComparisonCells.observation.key]: formatDiagnosticTrials(readingTrials, 'readingComprehension'),
});
assert.equal(diagnosticObservationsForPlan(withComprehension, 'Lecture')[0].criterion, 'readingComprehension');
assert.equal(priorityDomainEvidence(withComprehension)[0].observations[0].text, readExcerpt);
assert.ok(diagnosticIntervention({ criterion: 'readingComprehension', position: 'Obstacle retrouvé dans les deux conditions' }));
const comparedCells = diagnosticCells('countOneToOne');
const comparedStudent = withUlisChanges(student, {
  [comparedCells.position.key]: 'Partiel ou avec aide', [comparedCells.observation.key]: longComparison,
});
assert.equal(diagnosticObservationsForPlan(comparedStudent, 'Nombres et calcul')[0].observation, excerpt);
assert.ok(interviewDraftSchema.safeParse({ version: 1, revision: crypto.randomUUID(),
  choice: { mode: 'diagnostic', domain: 'Nombres et calcul' }, deferred: [],
  state: { stage: 'questions', narrative: '', question: { key: diagnosticCells('countOneToOne').observation.key, draft: {
    answer: '', history: [], followUp: '', teaching: '', proposal: null, diagnosticComparison: { enabled: true, trials },
  } } },
}).success);
const classified = { decision: 'ready', question: '', teaching: '', proposal: readingObservation, position: readingPosition };
const readingReplyInput = { criterion: 'readingProfile' as const, turns: [] };
const readingFromNarrative = { ...input, ...readingReplyInput, label: readingStep.label, narrative: readingObservation };
assert.equal(interviewInput.safeParse(readingFromNarrative).success, true);
assert.equal(interviewInput.safeParse({ ...readingFromNarrative, criterion: undefined }).success, false);
assert.equal(interviewInput.safeParse({ ...readingFromNarrative, narrative: ' ' }).success, false);
assert.equal(hasQuestionWork({ answer: '', history: [], proposal: null, followUp: 'Quels mots-nombres prononce-t-elle au second essai ?',
  teaching: 'Comparer les deux suites.' }), true);
assert.deepEqual(parseCoachResponse(envelope(classified), readingReplyInput), classified);
assert.throws(() => parseCoachResponse(envelope(classified), { ...readingReplyInput, criterion: 'countAbstraction' }));
assert.throws(() => parseCoachResponse(envelope({ ...classified, position: '' }), readingReplyInput));
assert.throws(() => parseCoachResponse(envelope({ ...clarify, position: readingPosition }), readingReplyInput));
assert.deepEqual(parseCoachResponse(envelope({ ...clarify, position: '' }), readingReplyInput), { ...clarify, position: '' });

const needStep = steps.find(step => step.planField === 'need')!;
assert.equal(observationsToReuse(partialReading, steps[0], steps), undefined);
assert.equal(observationsToReuse(withUlisChanges(partialReading, { [readingCells.position.key]: 'Profil à préciser' }), steps[0], steps), undefined);
const studentWithReuse = withUlisChanges(positionedReading, {
  [reading.success.key]: 'Observe les images en lecture partagée.',
  [perspectives[1].cell.key]: 'L’AESH rapporte qu’il essaie une syllabe après un rappel.',
  [firstPerspective]: 'Autre priorité. Il utilise un crayon.',
  [oralFields.observation.key]: 'Autre domaine.',
  [oralFields.position.key]: 'Obstacle observé',
  [needStep.cell.key]: 'Une formulation du besoin déjà présente.',
});
const reused = observationsToReuse(studentWithReuse, needStep, steps)!;
assert.deepEqual(reused.observations.map(item => item.label), ['Point d’appui', readingStep.label + ' · ' + readingPosition, 'Regards des adultes']);
assert.deepEqual(reused.expected, {
  [reading.success.key]: 'Observe les images en lecture partagée.',
  [readingCells.position.key]: readingPosition, [readingCells.observation.key]: readingObservation,
  [perspectives[1].cell.key]: 'L’AESH rapporte qu’il essaie une syllabe après un rappel.',
});
assert.doesNotMatch(JSON.stringify(reused), /crayon|Autre domaine|déjà présente/);
const reuseInput = interviewInput.parse({ ...input, label: needStep.label, context: '', turns: [], reusableObservations: reused.observations });
const objectiveStep = steps.find(step => step.planField === 'objective')!;
const reuseForObjective = observationsToReuse(studentWithReuse, objectiveStep, steps)!;
assert.deepEqual(reuseForObjective.observations.map(item => item.label), [needStep.label, ...reused.observations.map(item => item.label)]);
assert.equal(reuseForObjective.expected[needStep.cell.key], 'Une formulation du besoin déjà présente.');
assert.equal(interviewInput.safeParse({ ...reuseInput, label: objectiveStep.label, reusableObservations: reuseForObjective.observations }).success, true);
const comprehensionCells = diagnosticCells('readingComprehension');
const twoReadingObservations = withUlisChanges(studentWithReuse, {
  [comprehensionCells.position.key]: 'Obstacle retrouvé dans les deux conditions',
  [comprehensionCells.observation.key]: 'Le personnage est désigné dans les deux conditions. La cause de l’action reste à expliquer.',
}, { lineKey: needStep.cell.key, domain: 'Lecture', priorityCriterion: 'readingComprehension' });
const comprehensionReuse = observationsToReuse(twoReadingObservations, objectiveStep, steps, 'readingComprehension')!;
assert.equal(comprehensionReuse.expected[readingCells.position.key], undefined);
assert.equal(comprehensionReuse.expected[comprehensionCells.position.key], 'Obstacle retrouvé dans les deux conditions');
assert.equal(comprehensionReuse.expected[needStep.cell.key], reuseForObjective.expected[needStep.cell.key]);
assert.equal(projectLines(twoReadingObservations).find(line => line.cells[0].key === needStep.cell.key)?.priorityCriterion, 'readingComprehension');
assert.match(projectLines(twoReadingObservations).find(line => line.cells[0].key === needStep.cell.key)!.title, /Comprendre les textes/);
const legacyReadingPriority = { ...studentWithReuse, ulisPriorityDomains: { [needStep.cell.key]: 'Lecture' },
  ulisReadingPriorities: { [needStep.cell.key]: 'readingProfile' } };
assert.equal(projectLines(legacyReadingPriority).find(line => line.cells[0].key === needStep.cell.key)?.priorityCriterion, 'readingProfile');
const legacyReadingPriorityDraft = interviewDraftSchema.parse({
  ...readingDraft, choice: { mode: 'priority', lineKey: needStep.cell.key, domain: 'Lecture', readingPriority: 'readingProfile' },
});
assert.deepEqual(legacyReadingPriorityDraft.choice,
  { mode: 'priority', lineKey: needStep.cell.key, domain: 'Lecture', priorityCriterion: 'readingProfile' });
assert.equal(interviewDraftSchema.safeParse({
  ...legacyReadingPriorityDraft, choice: { ...legacyReadingPriorityDraft.choice, priorityCriterion: 'countOneToOne' },
}).success, false);
const activityInput = interviewInput.parse({ ...reuseInput, priorityActivity: 'Pour le prochain atelier, préparer une distribution de cinq bouchons.' });
assert.equal(interviewInput.safeParse({ ...activityInput, label: 'Point d’appui' }).success, false);
assert.equal(interviewInput.safeParse({ ...activityInput, priorityActivity: ' '.repeat(20) }).success, false);
assert.equal(interviewInput.safeParse({ ...activityInput, priorityActivity: 'a'.repeat(1201) }).success, false);
const activityDraft = interviewDraftSchema.parse({ ...readingDraft, choice: {
  ...readingDraft.choice, mode: 'priority', lineKey: lines[5].cells[0].key, domain: reading.title,
  priorityActivity: activityInput.priorityActivity,
} });
assert.deepEqual(resolveInterviewPath(student, activityDraft.choice)?.choice, activityDraft.choice);
assert.equal(interviewDraftSchema.safeParse(readingDraft).success, true);
assert.equal(interviewInput.safeParse({ ...input, turns: [] }).success, false);
assert.equal(interviewInput.safeParse({ ...reuseInput, label: 'Évaluation' }).success, false);
assert.equal(interviewInput.safeParse({ ...reuseInput, narrative: 'Ce récit est distinct.' }).success, false);
assert.equal(interviewInput.safeParse({ ...reuseInput, context: 'Autre priorité.' }).success, false);
assert.equal(interviewInput.safeParse({ ...reuseInput, reusableObservations: [] }).success, false);
const reuseRequest = requestBody('gpt-6.1-terra', reuseInput);
assert.deepEqual(reuseRequest.input[0], first.input[0]);
assert.deepEqual(reuseRequest.text.format.schema.required, [...first.text.format.schema.required, 'evidence']);
assert.doesNotMatch(JSON.stringify(reuseRequest.input[0]), /Anticipe deux mots/);
const readyFromObservation = { decision: 'ready', question: '', teaching: '', proposal: 'Vérifier une anticipation en relisant le mot.', evidence: [readingObservation] };
assert.deepEqual(parseCoachResponse(envelope(readyFromObservation), reuseInput), readyFromObservation);
assert.throws(() => parseCoachResponse(envelope({ ...readyFromObservation, evidence: ['Une phrase qui ne figure dans aucune observation.'] }), reuseInput));
assert.throws(() => parseCoachResponse(envelope({ ...readyFromObservation, evidence: [] }), reuseInput));
assert.throws(() => parseCoachResponse(envelope({ ...clarify, evidence: [readingObservation] }), reuseInput));
assert.deepEqual(parseCoachResponse(envelope({ ...clarify, evidence: [] }), reuseInput), { ...clarify, evidence: [] });
const correction = 'En classe, l’élève relit le mot après un rappel verbal.';
assert.deepEqual(parseCoachResponse(envelope({ ...readyFromObservation, evidence: [correction] }), {
  ...reuseInput, turns: [{ question: 'Dans quelle situation ?', answer: correction }],
}).evidence, [correction]);
assert.throws(() => parseCoachResponse(envelope({ ...readyFromObservation, evidence: [correction] }), {
  ...reuseInput, turns: [{ question: correction, answer: 'Je ne sais pas.' }],
}));
assert.ok(interviewDraftSchema.safeParse({ version: 1, revision: crypto.randomUUID(),
  choice: { mode: 'priority', domain: reading.title, lineKey: lines[5].cells[0].key }, deferred: [],
  state: { stage: 'questions', narrative: '', question: { key: needStep.cell.key, draft: {
    answer: '', followUp: '', teaching: '', history: [], proposal: readyFromObservation.proposal,
    reusedObservations: { signature: JSON.stringify(reused.observations), evidence: readyFromObservation.evidence },
  } } },
}).success);
const narrative: NarrativeInput = {
  topic: 'Lecture', narrative: 'Lit la consigne à voix haute.   Marque une pause au mot mercredi.',
  labels: ['Point d’appui', 'Obstacle observé'],
};
const accepted = groundedProposals({ proposals: {
  'Point d’appui': { text: 'Lit la consigne à voix haute.', evidence: ['Lit la consigne à voix haute.'] },
  'Obstacle observé': { text: 'Demande de l’aide.', evidence: ['Elle demande une aide.'] },
  'Évaluation': { text: 'À vérifier.', evidence: ['Marque une pause au mot mercredi.'] },
} }, narrative);
assert.deepEqual(accepted.map(p => p.label), ['Point d’appui']);
const pupilVoice = 'L’élève désigne la photo quand on lui propose les deux supports pour reprendre la recette.';
const pupilNarrative: NarrativeInput = { topic: 'Autonomie et initiative', narrative: pupilVoice, labels: ['Point de vue de l’élève'] };
assert.deepEqual(groundedProposals({ proposals: {
  'Point de vue de l’élève': { text: pupilVoice, evidence: [pupilVoice] },
  'Regards des adultes': { text: 'Il préfère la photo selon l’enseignant.', evidence: [pupilVoice] },
} }, pupilNarrative).map(p => p.label), ['Point de vue de l’élève']);
assert.deepEqual(
  narrativeRequestBody('gpt-6.1-terra', narrative).input[0],
  narrativeRequestBody('gpt-6.1-terra', { ...narrative, narrative: 'Un autre récit.' }).input[0],
);
const reviewFields = {
  strength: 'Montre la syllabe lorsqu’elle est visible.',
  obstacle: 'Perd le fil après la première étape.', need: 'Garder visible la prochaine étape.',
  objective: 'Lire une phrase inédite.', device: 'En ULIS, montrer le découpage.',
  transfer: 'Utiliser aussi le découpage en lecture du matin.', assessment: 'Compter les mots copiés.',
};
const legitimateReviewSignal = {
  observation: 'La mesure porte sur la copie.', question: 'Comment observer la lecture ?',
  evidence: [{ field: 'objective', quote: 'Lire une phrase inédite.' }, { field: 'assessment', quote: 'Compter les mots copiés.' }],
};
assert.equal(groundedReviewSignals({ assessment: legitimateReviewSignal }, reviewFields).length, 1);
assert.deepEqual(groundedReviewSignals({ assessment: { ...legitimateReviewSignal,
  evidence: [{ field: 'need', quote: 'Garder visible la prochaine étape.' }, legitimateReviewSignal.evidence[1]],
} }, reviewFields), []);
assert.deepEqual(groundedReviewSignals({ assessment: { ...legitimateReviewSignal,
  evidence: [{ field: 'objective', quote: 'Un extrait absent.' }, legitimateReviewSignal.evidence[1]],
} }, reviewFields), []);
assert.ok(!reviewInput.safeParse({ ...reviewFields, strength: '', obstacle: '', need: '', device: '', transfer: '', assessment: '' }).success);
assert.equal(hasReviewPair('objective', field => field === 'objective' || field === 'strength'), true);
assert.equal(hasReviewPair('objective', field => field === 'strength'), false);
const broadReview = { ...reviewFields, objective: 'Devenir autonome dans toutes les situations.' };
const objectiveSignal = { observation: 'La compétence couvre plusieurs tâches.', question: 'Dans quelle tâche veut-on voir le geste ?',
  evidence: [{ field: 'objective', quote: broadReview.objective }, { field: 'strength', quote: broadReview.strength }] };
assert.equal(groundedReviewSignals({ objective: objectiveSignal }, broadReview)[0]?.check, 'objective');
const shortObjective = { ...broadReview, objective: 'Lire.' };
const shortSignal = { ...objectiveSignal,
  evidence: [{ field: 'objective', quote: shortObjective.objective }, objectiveSignal.evidence[1]],
};
assert.equal(groundedReviewSignals({ objective: shortSignal }, shortObjective)[0]?.check, 'objective');
assert.deepEqual(groundedReviewSignals({ objective: shortSignal }, { ...shortObjective, objective: 'Lire. Chercher la première syllabe du mot.' }), []);
assert.deepEqual(groundedReviewSignals({ objective: { ...objectiveSignal,
  evidence: [{ field: 'need', quote: broadReview.need }, objectiveSignal.evidence[1]],
} }, broadReview), []);
const excerptedReview = extractReviewFields({ ...reviewFields, assessment: 'Premier extrait. ' + 'Texte long '.repeat(400) + 'Dernier critère confirmé.' });
assert.deepEqual(excerptedReview.excerpted, ['assessment']);
assert.ok(excerptedReview.assessment.length <= reviewFieldLimit);
assert.match(excerptedReview.assessment, /Dernier critère confirmé\.$/);
assert.equal(reviewInput.safeParse(excerptedReview).success, true);
const invalidQuote = excerptedReview.assessment.split('\n')[0].slice(-30) + ' […] ' + excerptedReview.assessment.split('\n')[2].slice(0, 30);
assert.deepEqual(groundedReviewSignals({ assessment: { ...legitimateReviewSignal,
  evidence: [legitimateReviewSignal.evidence[0], { field: 'assessment', quote: invalidQuote }],
} }, excerptedReview), []);
const reviewedStudent = withUlisChanges(student, {
  revision1_plan_1_2: 'Objectif de la première révision',
  revision3_plan_3_2: 'Objectif repris en troisième révision',
  revision3_plan_3_6: 'Ancien bilan',
});
assert.equal(projectLines(reviewedStudent)[5].date, '01/12/2026');
assert.equal(planContext(reviewedStudent, lines[5].cells), 'Compétence visée — Objectif repris en troisième révision');
assert.equal(reviewSteps(lines[5].cells)[0].cell.key, 'revision3_plan_3_6');
assert.equal(reviewSteps(lines[5].cells)[0].priorityReview, true);
assert.equal(reviewSteps(lines[5].cells)[1].cell.key, 'bilanDate');
assert.equal(reviewSteps(lines[5].cells)[1].priorityReview, undefined);
const confirmedReviewPlan = priorityReviewPlan(reviewedStudent, lines[5].cells);
assert.deepEqual(confirmedReviewPlan, { objective: 'Objectif repris en troisième révision', assessment: '', device: '', transfer: '' });
assert.deepEqual(transferSourceForPlan(reviewedStudent, lines[5].cells), { objective: confirmedReviewPlan.objective, device: '' });
assert.equal(transferSourceForPlan(student, lines[5].cells), undefined);
const transferSource = { objective: confirmedReviewPlan.objective, device: 'L’enseignant propose la fiche en ULIS.' };
const transferInput = { ...input, label: 'Transfert en classe', transferSource };
assert.deepEqual(interviewInput.parse(transferInput).transferSource, transferSource);
assert.equal(interviewInput.safeParse({ ...transferInput, label: 'Évaluation' }).success, false);
assert.equal(interviewInput.safeParse({ ...transferInput, turns: [] }).success, false);
const choiceTrialInput = {
  ...transferInput, context: '', pupilChoiceTrial: { choice: 'Elle choisit la photo du fouet.', adults: 'L’AESH rapporte un usage de la liste.' },
};
assert.equal(interviewInput.safeParse(choiceTrialInput).success, true);
assert.equal(interviewInput.safeParse({ ...choiceTrialInput, context: 'Autre dossier.' }).success, false);
assert.equal(interviewInput.safeParse({ ...choiceTrialInput, label: 'Évaluation' }).success, false);
assert.deepEqual(requestBody('gpt-6.1-terra', choiceTrialInput).input[0], first.input[0]);
const trialReply = (assessment: string) => ({
  status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text',
    text: JSON.stringify({ decision: 'ready', question: '', teaching: '', proposal: 'Proposer la photo.', assessment }),
  }] }],
});
assert.equal(parseCoachResponse(trialReply('Noter si elle montre l’étape.'), choiceTrialInput).assessment, 'Noter si elle montre l’étape.');
assert.throws(() => parseCoachResponse(trialReply(''), choiceTrialInput), /évaluation incomplets/);
const countingTransferInput = {
  ...transferInput, topic: 'Nombres et calcul', context: '', countingTransfer: {
    criterion: 'countCardinality' as const, position: 'Partiel ou avec aide', task: 'give' as const,
    observation: 'L’élève prépare cinq jetons quand ils restent alignés.',
  },
};
assert.equal(interviewInput.safeParse(countingTransferInput).success, true);
assert.equal(interviewInput.safeParse({ ...countingTransferInput, priorityCriterion: 'countCardinality' }).success, true);
assert.equal(interviewInput.safeParse({ ...countingTransferInput, priorityCriterion: 'countOneToOne' }).success, false);
assert.equal(interviewInput.safeParse({ ...countingTransferInput, pupilChoiceTrial: choiceTrialInput.pupilChoiceTrial }).success, false);
assert.equal(interviewInput.safeParse({ ...countingTransferInput, countingTransfer: {
  ...countingTransferInput.countingTransfer, position: 'À observer',
} }).success, false);
assert.equal(interviewInput.safeParse({ ...countingTransferInput, topic: 'Lecture' }).success, false);
assert.equal(parseCoachResponse(trialReply('Relever l’arrêt à cinq.'), countingTransferInput).assessment, 'Relever l’arrêt à cinq.');
assert.throws(() => parseCoachResponse(trialReply(''), countingTransferInput), /évaluation incomplets/);
assert.equal(formatCountingAssessment('Relever l’arrêt à cinq.', ' Jeudi, à l’accueil. '),
  'Moment prévu · Jeudi, à l’accueil.\nRelever l’arrêt à cinq.');
assert.equal(formatCountingAssessment('Relever l’arrêt à cinq.', ''), 'Relever l’arrêt à cinq.');
assert.equal(interviewInput.safeParse({ ...countingTransferInput, countingTransfer: {
  ...countingTransferInput.countingTransfer, timing: 'Jeudi, à l’accueil.',
} }).success, true);
assert.equal(questionDraftSchema.safeParse({
  answer: '', history: [], followUp: '', teaching: '', proposal: null,
  countingTransfer: { criterion: 'countCardinality', task: 'give', assessment: 'Relever l’arrêt à cinq.', copyAssessment: true },
}).success, true);
const classroomDraft = { ...newClassroomEvidenceDraft(), task: 'Lecture du protocole.', support: 'La fiche est à portée de main.',
  supportUsed: 'Un rappel de l’AESH.',
  observation: 'Reprend la lecture après avoir utilisé la fiche.' };
assert.equal(classroomEvidenceFromDraft(newClassroomEvidenceDraft()), undefined);
const observedClass = classroomEvidenceFromDraft(classroomDraft)!;
assert.match(formatClassroomEvidence(observedClass), /lecture après avoir utilisé la fiche/);
assert.match(formatClassroomEvidence(observedClass), /Aides à disposition · La fiche est à portée de main/);
assert.match(formatClassroomEvidence(observedClass), /Aides utilisées et interventions · Un rappel de l’AESH/);
assert.match(formatClassroomEvidence(classroomEvidenceFromDraft({ ...classroomDraft, supportUsed: '' })!), /Utilisation des aides non renseignée/);
const oldClassroomDraft = { ...classroomDraft, support: 'Un rappel de l’AESH.', supportUsed: undefined };
assert.match(formatClassroomEvidence(classroomEvidenceFromDraft(oldClassroomDraft)!), /Aide · Un rappel de l’AESH/);
assert.equal(classroomEvidenceFromDraft({ ...classroomDraft, supportUsed: 'a'.repeat(701) }), undefined);
const pendingClass = classroomEvidenceFromDraft({ ...classroomDraft, status: 'pending', pendingNote: 'À vérifier en sciences.' })!;
assert.deepEqual(pendingClass, { status: 'pending', pendingNote: 'À vérifier en sciences.' });
assert.doesNotMatch(formatClassroomEvidence(pendingClass), /rappel|reprend/i);
const classroomInput = { ...input, label:'Bilan de la priorité', reviewPlan: confirmedReviewPlan, classroomEvidence: observedClass, turns: [] };
assert.deepEqual(interviewInput.parse(classroomInput).classroomEvidence, observedClass);
const assessmentReference = 'En sciences, relever la reprise de la lecture après consultation spontanée de la fiche.';
const assessedDraft = { ...classroomDraft, assessmentReference, assessmentComparison: 'changed' as const,
  assessmentDifference: 'L’AESH a rappelé la présence de la fiche.' };
const assessedEvidence = classroomEvidenceFromDraft(assessedDraft)!;
assert.ok(interviewInput.safeParse({ ...classroomInput, classroomEvidence: assessedEvidence,
  reviewPlan: { ...confirmedReviewPlan, assessment: assessmentReference } }).success);
assert.equal(interviewInput.safeParse({ ...classroomInput, classroomEvidence: assessedEvidence }).success, false);
assert.equal(classroomEvidenceFromDraft({ ...assessedDraft, assessmentReference: undefined }), undefined);
assert.equal(classroomEvidenceFromDraft({ ...assessedDraft, assessmentDifference: '' }), undefined);
assert.match(formatClassroomEvidence(assessedEvidence), /Écart relevé · L’AESH a rappelé[\s\S]*Évaluation prévue lors du relevé/);
const longAssessedEvidence = classroomEvidenceFromDraft({ ...assessedDraft, observation: classroomDraft.observation.repeat(20) })!;
const abridgedAssessment = classroomReviewExcerpt(formatClassroomEvidence(longAssessedEvidence), 1200)!;
assert.ok(abridgedAssessment.length <= 1200);
assert.match(abridgedAssessment, /Relevé de classe 1[\s\S]*Écart relevé[\s\S]*Évaluation prévue lors du relevé/);
const workAcrossSessions = {
  ...classroomDraft, session: 'Mardi',
  additional: [
    { ...newClassroomObservation(), session: 'Jeudi', task: 'Nouveau protocole de sciences.', support: 'Fiche et rappel disponibles.',
      supportUsed: 'Aucun rappel de l’AESH. Elle consulte la fiche.', observation: 'Elle désigne thermomètre et reprend la lecture.' },
    { ...newClassroomObservation(), session: 'Vendredi', task: 'Protocole avec quatre mots nouveaux.', support: 'Fiche laissée visible.',
      supportUsed: 'L’enseignant indique le premier mot.', observation: 'Elle reprend après le pointage.' },
  ],
};
const series = classroomEvidenceFromDraft(workAcrossSessions)!;
assert.ok(interviewInput.safeParse({ ...classroomInput, classroomEvidence: series }).success);
assert.match(formatClassroomEvidence(series), /Relevé de classe 1[\s\S]*Mardi[\s\S]*Relevé de classe 2[\s\S]*Jeudi[\s\S]*Relevé de classe 3[\s\S]*Vendredi/);
assert.equal(classroomEvidenceFromDraft({ ...workAcrossSessions, additional: [newClassroomObservation()] }), undefined);
assert.equal(classroomEvidenceFromDraft({ ...workAcrossSessions, additional: Array.from({ length: 4 }, () => workAcrossSessions.additional[0]) }), undefined);
const longSeries = classroomEvidenceFromDraft({
  ...workAcrossSessions, observation: classroomDraft.observation.repeat(20),
  additional: workAcrossSessions.additional.map(item => ({ ...item, observation: item.observation.repeat(20) })),
})!;
const abridged = classroomReviewExcerpt(formatClassroomEvidence(longSeries) + '\n\nSynthèse et suite proposée\nComparer de nouveaux protocoles.', 1200)!;
assert.ok(abridged.length <= 1200);
assert.match(abridged, /rappel de l’AESH[\s\S]*thermomètre[\s\S]*après le pointage[\s\S]*Comparer de nouveaux protocoles/);
assert.equal(interviewInput.safeParse({ ...classroomInput, label: 'Évaluation' }).success, false);
assert.deepEqual(requestBody('gpt-6.1-terra', classroomInput).input[0], first.input[0]);
assert.doesNotMatch(JSON.stringify(requestBody('gpt-6.1-terra', classroomInput).input[0]), /Un rappel de l’AESH|Lecture du protocole/);
const reviewRequest = requestBody('gpt-6.1-terra', interviewInput.parse({ ...input, reviewPlan: confirmedReviewPlan }));
assert.deepEqual(reviewRequest.input[0], first.input[0]);
assert.deepEqual(JSON.parse(reviewRequest.input[1].content as string).reviewPlan, confirmedReviewPlan);
assert.doesNotMatch(JSON.stringify(reviewRequest.input[0]), /Objectif repris en troisième révision/);
const revisionInput = {
  fromLineKey: 'revision3_plan_3_1', expectedLatest: 3, expectedReview: 'Ancien bilan', domain: 'Lecture',
  objective: 'Objectif repris en troisième révision', date: '2026-12-07',
  observation: 'Relit sa phrase le 6 décembre sans fiche.',
};
const created = prepareUlisRevision(reviewedStudent.ulis2018!, revisionInput);
assert.deepEqual(created.cells, { revision4_date: '07/12/2026', revision4_plan_1_2: revisionInput.objective });
const nextInput = {
  ...revisionInput, objective: undefined, expectedObjective: revisionInput.objective,
  expectedAssessment: reviewedStudent.ulis2018?.revision3_plan_3_5 ?? '',
  nextObjective: 'Retrouver seul le mot suivant avec la fiche disponible.',
  rationale: 'Après le rappel, l’élève reprend avec la fiche.',
};
const nextCreated = prepareUlisRevision(reviewedStudent.ulis2018!, nextInput);
assert.equal(nextCreated.cells.revision4_plan_1_2, nextInput.nextObjective);
assert.equal(nextCreated.origin.rationale, nextInput.rationale);
assert.throws(() => prepareUlisRevision(reviewedStudent.ulis2018!, { ...nextInput, expectedAssessment: 'autre évaluation' }), /a été modifié/);
assert.throws(() => prepareUlisRevision(reviewedStudent.ulis2018!, { ...nextInput, expectedObjective: 'autre objectif' }), /a été modifié/);
assert.throws(() => prepareUlisRevision(reviewedStudent.ulis2018!, { ...nextInput, objective: revisionInput.objective }), /une seule formulation/);
const nextAnalysis = nextRevisionAnalysisSchema.parse({
  domain: 'Lecture', objective: 'Reprendre la lecture après une pause.', assessment: 'Noter si elle consulte la fiche.',
  review: 'Après le rappel, elle ouvre la fiche et reprend sa lecture.', detail: 'Garder la fiche.',
});
const nextAdvice = { question: '', objective: 'Reprendre sa lecture en consultant la fiche après la consigne.',
  rationale: 'La reprise a été observée après un rappel.', evidence: ['elle ouvre la fiche et reprend sa lecture.'] };
const nextResponse = (advice: typeof nextAdvice) => ({ status: 'completed',
  output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(advice) }] }] });
assert.deepEqual(parseNextRevisionAdvice(nextResponse(nextAdvice), nextAnalysis), nextAdvice);
assert.throws(() => parseNextRevisionAdvice(nextResponse({ ...nextAdvice, evidence: ['Garder la fiche.'] }), nextAnalysis));
const nextObservation = 'Vendredi, elle ouvre la fiche après le seul rappel.';
const fromOpening = { ...nextAdvice, evidence: [nextObservation] };
assert.deepEqual(parseNextRevisionAdvice(nextResponse(fromOpening), { ...nextAnalysis, openingObservation: nextObservation }), fromOpening);
assert.throws(() => parseNextRevisionAdvice(nextResponse(fromOpening), nextAnalysis));
assert.deepEqual(nextRevisionRequestBody('gpt-6.1-terra', nextAnalysis).input[0], first.input[0]);
assert.equal(ulisRevisionDate('2028-02-29'), '29/02/2028');
assert.equal(ulisRevisionDate('2026-02-29'), undefined);
for (const date of ['29/02/2028', '2028-02-29', '29.2.2028', 'le 29 février 2028.', '29-2-2028']) {
  assert.equal(normalizeSchoolDate(date), '29/02/2028', date);
}
assert.equal(normalizeSchoolDate('premier août 2027'), '01/08/2027');
assert.equal(normalizeSchoolDate('1er septembre 2026'), '01/09/2026');
assert.equal(normalizeSchoolDate('Le vingt-neuf février deux mille vingt-huit.'), '29/02/2028');
assert.equal(normalizeSchoolDate('le Premier septembre deux mille vingt-six'), '01/09/2026');
assert.equal(normalizeSchoolDate('trente et un décembre mille neuf cent quatre-vingt-dix-neuf'), '31/12/1999');
for (const date of ['29/02/2026', '31 juin 2026', '2026-04-00', '6/12', 'printemps 2024', 'aujourd’hui',
  '6 avril 2026, puis 8 mai 2026', '12/31/2026', '6/12-2026']) {
  assert.equal(normalizeSchoolDate(date), undefined, date);
}
const knownDates = ['birthDate', 'entreeUlis', 'sortieUlis', 'redaction', 'bilanDate',
  'revision1_date', 'revision4_date', 'notifications_1_1', 'notifications_1_2',
  'notifications_2_1', 'notifications_2_2', 'suivis_1_2', 'suivis_2_2', 'suivis_3_2', 'suivis_4_2'];
assert.ok(knownDates.every(key => isUlisDateKey(key) && isUlisCellKey(key)));
assert.ok(['revision4_plan_1_5', 'edt1_annee', 'suivis_4_3', 'notifications_3_1'].every(key => !isUlisDateKey(key)));
const administrativeHistory = withUlisChanges(reviewedStudent, { birthDate: '2014-03-12', entreeUlis: 'printemps 2024' });
assert.equal(readUlisCell(administrativeHistory, { key: 'birthDate', legacy: 'birthDate' }), '12/03/2014');
assert.equal(readUlisCell(administrativeHistory, { key: 'entreeUlis' }), 'printemps 2024');
assert.equal(administrativeHistory.birthDate, '2014-03-12');
assert.deepEqual(prepareUlisChanges({ birthDate: '12 mars 2014', bilanDate: '   ', revision4_plan_1_5: 'Dans deux semaines' }),
  { birthDate: '12/03/2014', bilanDate: '', revision4_plan_1_5: 'Dans deux semaines' });
assert.throws(() => prepareUlisChanges({ bilanDate: '31/04/2026' }), error => error instanceof InvalidUlisDate && error.fieldKey === 'bilanDate');
assert.throws(() => prepareUlisRevision(reviewedStudent.ulis2018!, { ...revisionInput, expectedLatest: 2 }), /ajoutée ailleurs/);
assert.throws(() => prepareUlisRevision(reviewedStudent.ulis2018!, { ...revisionInput, expectedReview: 'Bilan périmé' }), /a été modifié/);
assert.throws(() => prepareUlisRevision(reviewedStudent.ulis2018!, { ...revisionInput, objective: 'Autre objectif' }), /a été modifié/);
const revised = withUlisRevision(reviewedStudent, created);
const revisedLines = projectLines(revised);
const annualStudent = withUlisChanges(revised, {
  revision3_plan_2_6: 'Pendant le jeu, prépare cinq bouchons après un rappel.',
  revision4_plan_1_6: 'En sciences, vérifie la finale des mots avec le guide-ligne.',
});
const annualSources = annualReviewSources(annualStudent);
const currentReadingSource = annualSources.find(item => item.key === 'revision4_plan_1_6')!;
assert.equal(currentReadingSource.earlier, false);
assert.equal(annualSources.find(item => item.key === 'revision3_plan_3_6')?.earlier, true);
assert.equal(annualSources.find(item => item.key === 'revision3_plan_2_6')?.earlier, false);
assert.match(currentReadingSource.label, /Révision 4.*projet du/);
assert.equal(currentReadingSource.expected.revision4_plan_1_6, currentReadingSource.text);
assert.equal(currentReadingSource.expected.revision4_date, annualStudent.ulis2018?.revision4_date);
const annualWithPendingClassroom = annualReviewSources(withUlisChanges(annualStudent, {
  revision4_plan_1_6: 'En classe de référence\nLa situation reste à observer.\nRelire jeudi avec un guide-ligne.',
}));
const pendingClassroomSource = annualWithPendingClassroom.at(-1)!;
assert.equal(pendingClassroomSource.key, 'revision4_plan_1_6');
assert.equal(pendingClassroomSource.classroomPending, true);
assert.match(pendingClassroomSource.label, /Classe à observer/);
assert.equal(pendingClassroomSource.expected.revision4_plan_1_6, pendingClassroomSource.text);
assert.deepEqual(defaultAnnualReviewSources(annualWithPendingClassroom).map(source => source.key),
  ['revision3_plan_2_6', 'revision3_plan_3_6']);
assert.deepEqual(defaultAnnualReviewSources([pendingClassroomSource]), []);
assert.deepEqual(defaultAnnualReviewSources(annualSources).map(source => source.key),
  ['revision4_plan_1_6', 'revision3_plan_2_6']);
const recentObservation = 'Observation de suivi\nLe 7 décembre, en sciences, l’enseignant lui donne la consigne de lecture. La fiche de syllabes reste accessible. ' +
  'Elle ouvre la fiche et pointe la finale de « thermomètre » avant de reprendre le mot entier. L’enseignant ne pointe aucun mot.';
const longPriorityReview = 'En classe de référence\n\n' + Array.from({ length: 4 }, (_, index) =>
  `Relevé de classe ${index + 1}\nSituation · Sciences\nObservation · ${'L’élève lit avec le guide-ligne. '.repeat(30)}`).join('\n\n') +
  '\n\nSynthèse et suite proposée\nL’équipe prévoit un autre essai.';
const reviewWithFollowUp = [longPriorityReview, recentObservation].join('\n\n');
const annualExcerpt = annualPriorityReviewExcerpt(reviewWithFollowUp);
assert.ok(annualExcerpt.length <= 1200 && annualExcerpt.includes(recentObservation));
assert.match(annualExcerpt, /Relevé de classe 1/);
assert.equal(annualPriorityReviewExcerpt(recentObservation), recentObservation);
const updatedAnnualSource = annualReviewSources(withUlisChanges(annualStudent, { revision4_plan_1_6: reviewWithFollowUp }))
  .find(item => item.key === 'revision4_plan_1_6');
assert.equal(updatedAnnualSource?.text, annualExcerpt);
assert.equal(updatedAnnualSource?.expected.revision4_plan_1_6, reviewWithFollowUp);
const annualAnalyses = withUlisChanges(annualStudent, {
  bilan_1_1: 'Le 3 décembre, l’élève prend le guide-ligne de sa propre initiative.',
  bilan_2_1: 'En classe, l’élève s’arrête au cinquième bouchon après un rappel.',
});
const validatedAttitudes = annualReviewSources(annualAnalyses, projectLines(annualAnalyses), 'bilan_1_2');
const validatedLearning = annualReviewSources(annualAnalyses, projectLines(annualAnalyses), 'bilan_2_2');
assert.deepEqual(validatedAttitudes[0], {
  key: 'bilan_1_1', kind: 'analysis', label: 'Analyse annuelle validée · Attitudes et comportements',
  text: annualAnalyses.ulis2018!.bilan_1_1, expected: { bilan_1_1: annualAnalyses.ulis2018!.bilan_1_1 }, earlier: false,
});
assert.equal(validatedLearning[0]?.key, 'bilan_2_1');
assert.equal(validatedLearning[0]?.expected.bilan_2_1, annualAnalyses.ulis2018?.bilan_2_1);
assert.ok(!validatedAttitudes.some(source => source.key === 'bilan_2_1'));
assert.ok(!annualReviewSources(annualAnalyses, undefined, 'perspectivesScolarisation').some(source => source.kind === 'analysis'));
for (const field of annualReviewFields) {
  assert.equal(annualReviewSteps().find(step => step.cell.key === field)?.label, annualReviewLabels[field]);
}
const annualDraft = interviewDraftSchema.parse({
  ...readingDraft,
  choice: { mode: 'annual' },
  state: { stage: 'questions', narrative: '', question: { key: 'bilan_2_1',
    draft: { answer: '', history: [], proposal: null, followUp: '', teaching: '', annualReviewSources: ['revision4_plan_1_6'] } } },
});
assert.ok(resolveInterviewPath(annualStudent, annualDraft.choice)?.steps.some(step => step.cell.key === 'bilanDate'));
assert.equal(draftStepsForReview(annualStudent, annualDraft)[0]?.label, annualReviewLabels.bilan_2_1);
const annualInput = { ...input, topic: 'Bilan annuel', label: annualReviewLabels.bilan_2_1, annualField: 'bilan_2_1' as const,
  context: '', turns: [], reusableObservations: [annualSources[0], annualSources[1]].map(({ label, text }) => ({ label, text })) };
assert.equal(interviewInput.safeParse(annualInput).success, true);
assert.equal(interviewInput.safeParse({ ...annualInput, label: annualReviewLabels.bilan_1_1 }).success, false);
assert.equal(interviewInput.safeParse({ ...annualInput, context: 'Ancienne hypothèse pédagogique.' }).success, false);
assert.deepEqual(requestBody('gpt-6.1-terra', annualInput).input[0], first.input[0]);
const importText = 'En classe, l’élève reprend les mots après un rappel et avec le guide-ligne.';
const historicalInput = historicalImportSchema.parse({ text: ' ' + importText, includeIdentity: false });
const historicalRequest = historicalImportRequestBody('gpt-6.1-terra', historicalInput);
assert.equal(historicalRequest.store, false);
assert.deepEqual(JSON.parse(historicalRequest.input[1].content), { text: importText, includeIdentity: false });
assert.deepEqual(historicalRequest.text.format.schema.required, ['level', 'globalProfile', 'strengths', 'difficulties']);
assert.equal(historicalImportSchema.safeParse({ text: '  ', includeIdentity: false }).success, false);
const importReply = { status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text',
  text: JSON.stringify({ firstName: 'Prénom étranger au dossier', level: ' CM1 ', familyContacts: [{ name: 'Autre parent' }],
    strengths: { academicSkills: [importText, ' '] }, difficulties: { cognitiveDifficulties: [] } }),
}] }] };
assert.deepEqual(parseHistoricalImport(importReply, false), { level: 'CM1', strengths: { academicSkills: [importText] } });
assert.equal(parseHistoricalImport(importReply, true).familyContacts?.[0].name, 'Autre parent');
const planInput = revisionPlanAnalysisSchema.parse({
  domain: 'Lecture', objective: 'Repérer la finale avant de dire le mot entier.',
  device: 'Utiliser un guide-ligne sur une liste de mots.', transfer: '', assessment: '',
  turns: [{ question: 'Dans quelle activité de classe ?', answer: 'Lire les mots du texte de sciences avec le guide-ligne.' }],
});
const planReply: RevisionPlanReply = {
  device: '', transfer: 'Repérer la finale avec le guide-ligne lors de la lecture du texte de sciences.',
  assessment: 'Noter le repérage de la finale avant la lecture du mot entier, avec le guide-ligne disponible.',
  question: '', guidance: '',
};
const planResponse = (reply: RevisionPlanReply) => ({
  status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(reply) }] }],
});
assert.deepEqual(revisionPlanRequestBody('gpt-6.1-terra', planInput).input[0], first.input[0]);
assert.deepEqual(parseRevisionPlanReply(planResponse(planReply), planInput), planReply);
assert.throws(() => parseRevisionPlanReply(planResponse({ ...planReply, device: 'Une action différente.' }), planInput));
assert.throws(() => parseRevisionPlanReply(planResponse({ ...planReply, assessment: '' }), planInput));
const pendingPlanDraft = interviewDraftSchema.parse({
  version: 1, revision: 'd2397acc-7ae4-45de-abff-20fff08148a5', deferred: [],
  choice: { mode: 'priority', lineKey: 'revision4_plan_1_1', domain: 'Lecture' },
  state: { stage: 'questions', narrative: '', question: { key: 'revision4_plan_1_1',
    draft: { answer: '', history: [], teaching: '', followUp: '', proposal: null, revisionPlan: {
      answer: 'Je garde le guide-ligne.', question: 'Quand gardez-vous le guide-ligne ?', guidance: '', turns: [],
    } },
  } },
});
const openPlan = withUlisChanges(revised, { revision4_plan_1_1: '', revision4_plan_1_3: planInput.device });
assert.equal(draftStepsForReview(openPlan, pendingPlanDraft)[0]?.label, 'Actions et évaluation de la priorité');
const filledPlan = withUlisChanges(openPlan, { revision4_plan_1_4: planReply.transfer, revision4_plan_1_5: planReply.assessment });
assert.deepEqual(draftStepsForReview(filledPlan, pendingPlanDraft), []);
assert.equal(revised.ulis2018?.revision3_plan_3_6, 'Ancien bilan');
assert.equal(revised.ulis2018?.revision4_plan_1_6, undefined);
assert.equal(revisedLines[6].origin?.domain, 'Lecture');
assert.equal(revisedLines[6].domain, 'Lecture');
assert.equal(revisedLines[6].inProgress, true);
assert.equal(revisedLines[6].revision, 4);
assert.equal(revisedLines[recommendedLineIndex(revisedLines)].cells[0].key, 'revision4_plan_1_1');
const completedLatest = withUlisChanges(revised, { revision4_plan_1_6: 'Priorité revue' });
const completedLines = projectLines(completedLatest);
assert.equal(completedLines[recommendedLineIndex(completedLines)].cells[0].key, 'revision4_plan_2_1');
const assigned = withUlisChanges(completedLatest, { maths_1_1: 'Sélectionne les quantités à comparer.' },
  { lineKey: 'revision4_plan_2_1', domain: 'Nombres et calcul' });
const assignedLines = projectLines(assigned);
assert.equal(assignedLines[7].domain, 'Nombres et calcul');
assert.equal(assignedLines[7].inProgress, true);
assert.equal(assignedLines[recommendedLineIndex(assignedLines)].cells[0].key, 'revision4_plan_2_1');
const latestEmpty = withUlisChanges(assigned, { revision5_date: '08/12/2026' });
const linesWithEmptyLatest = projectLines(latestEmpty);
assert.equal(linesWithEmptyLatest[recommendedLineIndex(linesWithEmptyLatest, true)].cells[0].key, 'revision4_plan_1_1');
assert.equal(linesWithEmptyLatest[recommendedLineIndex(linesWithEmptyLatest)].cells[0].key, 'revision5_plan_1_1');
const evaluationAddress = findUlisCell(revised, 'revision4_plan_1_5');
assert.equal(evaluationAddress?.pageNumber, 7);
assert.equal(evaluationAddress?.table.rows[evaluationAddress.rowIndex].cells[0].key, 'revision4_plan_1_1');
assert.equal(rowSteps(7, evaluationAddress!.table, evaluationAddress!.rowIndex).find(step => step.label === 'Évaluation')?.cell.key,
  'revision4_plan_1_5');
assert.equal(findUlisCell(revised, 'revision4_plan_1_5', 8), undefined);
const exactDraft = interviewDraftSchema.parse({
  version: 1, revision: 'd2397acc-7ae4-45de-abff-20fff08148a5',
  choice: { mode: 'row', pageNumber: 7, rowKey: 'revision4_plan_1_1', cellKey: 'revision4_plan_1_5' },
  deferred: [], state: { stage: 'questions', narrative: '', question: null },
});
assert.ok(exactDraft.choice.mode === 'row' && exactDraft.choice.cellKey === 'revision4_plan_1_5');
const previousEvaluation = 'Vérifier la copie le 18 décembre.';
const correctionDraft = interviewDraftSchema.parse({
  ...exactDraft,
  choice: { ...exactDraft.choice, planRevision: {
    check: 'assessment', question: 'Quelle trace permet de voir le geste ?', evidence: [],
    expected: [{ key: 'revision4_plan_1_5', value: previousEvaluation }],
  } },
  state: { stage: 'questions', narrative: '', question: { key: 'revision4_plan_1_5',
    draft: { answer: 'Noter les mots lus.', history: [], teaching: '', followUp: '', proposal: null } } },
});
const studentWithEvaluation = withUlisChanges(revised, { revision4_plan_1_5: previousEvaluation });
assert.equal(isInterviewDraftComplete(studentWithEvaluation, correctionDraft), false);
assert.deepEqual(draftStepsForReview(studentWithEvaluation, correctionDraft).map(({ label, question }) => [label, question]),
  [['Évaluation', 'Quelle trace permet de voir le geste ?']]);
assert.equal(resolveInterviewPath(studentWithEvaluation, { ...correctionDraft.choice, mode: 'row', pageNumber: 7,
  rowKey: 'revision4_plan_1_1', cellKey: 'revision4_plan_1_2' }), undefined);
const planRevisionCoachInput = interviewInput.parse({ ...input, label: 'Évaluation', context: '', planRevision: {
  check: 'assessment', previousText: previousEvaluation, question: 'Quelle trace permet de voir le geste ?', evidence: [],
} });
assert.deepEqual(requestBody('gpt-6.1-terra', planRevisionCoachInput).input[0], first.input[0]);
assert.doesNotMatch(JSON.stringify(requestBody('gpt-6.1-terra', planRevisionCoachInput).input[0]), /Vérifier la copie/);
assert.equal(interviewInput.safeParse({ ...planRevisionCoachInput, label: 'Compétence visée' }).success, false);
assert.equal(interviewInput.safeParse({ ...planRevisionCoachInput, turns: [] }).success, false);
assert.equal(interviewInput.safeParse({ ...planRevisionCoachInput, context: 'Autre observation.' }).success, false);
const recording = {
  ...input, context: '', label: followUpObservationLabel, question: followUpObservationQuestion,
  followUpObservation: { previousReview: 'Le cinq décembre, l’élève reprend après un pointage.',
    preparation: { task: 'Lire un extrait comparable.', comparison: 'Garder la fiche et vérifier le rappel seul.', record: 'Noter la reprise.' } },
};
assert.equal(interviewInput.safeParse(recording).success, true);
assert.equal(interviewInput.safeParse({ ...recording, turns: [] }).success, false);
assert.equal(interviewInput.safeParse({ ...recording, reviewPlan: confirmedReviewPlan }).success, false);
assert.deepEqual(requestBody('gpt-6.1-terra', recording).input[0], first.input[0]);
const reviewedRecording = withUlisChanges(revised, { revision4_plan_1_6: 'Le cinq décembre, l’élève reprend après un pointage.' });
const followUpDraft = interviewDraftSchema.parse({
  ...exactDraft,
  choice: { mode: 'row', pageNumber: 7, rowKey: 'revision4_plan_1_1', cellKey: 'revision4_plan_1_6',
    plannedObservation: { ...recording.followUpObservation.preparation,
      source: { review: recording.followUpObservation.previousReview, objective: '', assessment: '' } },
  },
  state: { stage: 'questions', narrative: '', question: { key: 'revision4_plan_1_6',
    draft: { answer: 'Noter les mots lus.', history: [], teaching: '', followUp: '', proposal: null } } },
});
const recordingPath = resolveInterviewPath(reviewedRecording, followUpDraft.choice)!;
assert.ok(recordingPath.steps.some(step => plannedObservationForStep(followUpDraft.choice, step)));
assert.equal(draftStepsForReview(reviewedRecording, followUpDraft)[0].label, followUpObservationLabel);
const recordingLine = 'revision4_plan_1_1';
const preparedRecording = { ...recording.followUpObservation.preparation, source: followUpSource(reviewedRecording, recordingLine)! };
const cardinality = diagnosticCells('countCardinality');
const correspondence = diagnosticCells('countOneToOne');
const observationOverview = {
  ...withUlisChanges(reviewedRecording, {
    [cardinality.position.key]: 'À observer',
    [correspondence.position.key]: correspondence.position.options[0],
    [correspondence.observation.key]: 'Associe un mot-nombre à chaque jeton.',
  }),
  ulisPriorityFollowUps: { [recordingLine]: preparedRecording },
  ulisDiagnosticPreparations: { countOneToOne: diagnosticPreparationExamples.countOneToOne },
};
assert.deepEqual(nextObservations(observationOverview).map(item => [item.kind, item.key]), [
  ['followUp', recordingLine], ['diagnostic', cardinality.observation.key],
]);
const matchingFollowUpDraft = { ...followUpDraft, choice: {
  ...followUpDraft.choice, mode: 'row' as const, pageNumber: 7, rowKey: recordingLine, plannedObservation: preparedRecording,
} };
assert.deepEqual(nextObservations(observationOverview, matchingFollowUpDraft).map(item => item.key), [cardinality.observation.key]);
assert.deepEqual(nextObservations(observationOverview, followUpDraft).map(item => item.key), [recordingLine, cardinality.observation.key]);
const revisedOverview = withUlisChanges(observationOverview, { revision4_plan_1_5: 'Relire une consigne différente.' });
assert.deepEqual(nextObservations(revisedOverview, followUpDraft).map(item => [item.kind, item.key]), [
  ['diagnostic', cardinality.observation.key], ['outdated', recordingLine],
]);
const readyForClassroomReview = withUlisChanges(observationOverview, {
  revision4_plan_2_2: 'Expliquer la cause d’une action.',
  revision4_plan_2_5: 'Relever les indices montrés sur un récit lu à voix haute.',
  revision4_plan_3_2: 'Expliquer un autre événement.',
});
const classroomReviewKey = 'revision4_plan_2_6';
const classroomItem = nextObservations(readyForClassroomReview, matchingFollowUpDraft)[0];
assert.deepEqual(classroomItem, { kind: 'classroomReview', key: classroomReviewKey, label: 'Expliquer la cause d’une action.',
  detail: 'Relever les indices montrés sur un récit lu à voix haute.', context: 'Révision 4 · Projet · ligne 2' });
assert.deepEqual(nextObservations(readyForClassroomReview).map(item => item.kind), ['classroomReview', 'followUp', 'diagnostic']);
const classroomInterviewDraft = interviewDraftSchema.parse({
  ...exactDraft,
  choice: { mode: 'row', pageNumber: 7, rowKey: 'revision4_plan_2_1', cellKey: classroomReviewKey, classroomReview: true },
  state: { stage: 'questions', narrative: '', question: { key: classroomReviewKey,
    draft: { answer: 'Elle explique en désignant la porte.', history: [], teaching: '', followUp: '', proposal: null } } },
});
assert.ok(draftStepsForReview(readyForClassroomReview, classroomInterviewDraft).some(step => step.key === classroomReviewKey));
assert.deepEqual(nextObservations(readyForClassroomReview, classroomInterviewDraft).map(item => item.kind), ['followUp', 'diagnostic']);
const storedPendingClassroomReview = formatClassroomEvidence(pendingClass);
const waitingForClassroomReview = withUlisChanges(readyForClassroomReview, { [classroomReviewKey]: storedPendingClassroomReview });
const earlierClassroomText = 'Synthèse et suite proposée\nEn ULIS, elle montre le flacon après un rappel.';
assert.deepEqual(pendingClassroomReview(storedPendingClassroomReview + '\n\n' + earlierClassroomText), {
  note: 'À vérifier en sciences.', previous: earlierClassroomText,
});
assert.deepEqual(pendingClassroomReview([storedPendingClassroomReview, 'Précisions\nNouveau constat en ULIS.',
  classroomHistoryHeading + '\n' + earlierClassroomText].join('\n\n')), {
  note: 'À vérifier en sciences.', previous: 'Précisions\nNouveau constat en ULIS.\n\n' + earlierClassroomText,
});
assert.deepEqual(pendingClassroomReview('En classe de référence\nLa situation reste à observer.\n\n' + earlierClassroomText), {
  note: '', previous: earlierClassroomText,
});
assert.equal(pendingClassroomReview(storedPendingClassroomReview + '\n\nObservation de suivi\nL’élève montre le flacon.'), undefined);
assert.equal(nextObservations(waitingForClassroomReview)[0].detail,
  'Relever les indices montrés sur un récit lu à voix haute.\nÀ vérifier en sciences.');
assert.equal(isInterviewDraftComplete(waitingForClassroomReview, classroomInterviewDraft), false);
assert.deepEqual(nextObservations(waitingForClassroomReview, classroomInterviewDraft).map(item => item.kind), ['followUp', 'diagnostic']);
assert.equal(isInterviewDraftComplete(withUlisChanges(waitingForClassroomReview, { [classroomReviewKey]: 'Bilan de classe validé.' }),
  classroomInterviewDraft), true);
assert.deepEqual(nextObservations(withUlisChanges(readyForClassroomReview, { [classroomReviewKey]: 'Bilan de classe validé.' }))
  .map(item => item.kind), ['followUp', 'diagnostic']);
const reviewStartingPoint = 'Bilan antérieur · Révision 3 · Projet · ligne 3 · projet du 01/12/2026\nAncien bilan\nObservation à l’ouverture de cette révision · Relit sa phrase le 6 décembre sans fiche.';
assert.equal(previousRevisionContext(revised, revisedLines[6], revisedLines), reviewStartingPoint);
const updatedPrior = withUlisChanges(revised, { revision3_plan_3_6: 'Correction du bilan ancien.', revision3_date: '02/12/2026' });
const updatedPriorLines = projectLines(updatedPrior);
assert.equal(previousRevisionContext(updatedPrior, updatedPriorLines[6], updatedPriorLines), reviewStartingPoint);
const legacyOrigin = { ...updatedPrior, ulisRevisionOrigins: { revision4: {
  fromLineKey: revisionInput.fromLineKey, domain: revisionInput.domain, observation: revisionInput.observation,
} } };
const legacyLines = projectLines(legacyOrigin);
assert.match(previousRevisionContext(legacyOrigin, legacyLines[6], legacyLines), /02\/12\/2026\nCorrection du bilan ancien/);
assert.equal(audioExtension('audio/webm;codecs=opus'), 'webm');
assert.equal(audioExtension('audio/mp4'), 'm4a');
assert.equal(audioExtension('audio/ogg;codecs=opus'), 'ogg');
assert.equal(audioExtension('video/webm'), undefined);
assert.ok(MAX_DICTATION_BYTES < 1_000_000);
console.log('OK · couverture de la trame, révisions, contexte, cache et contrat de relance.');
