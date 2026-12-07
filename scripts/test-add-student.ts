// Exécuter avec les émulateurs locaux Auth et Firestore démarrés sur 9099 et 8080.
// NEXT_PUBLIC_PPI_EMULATORS=1 npx tsx scripts/test-add-student.ts
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createUserWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { diagnosticCells } from '../src/lib/ppi-diagnostic-criteria';
import { currentPriorityFollowUp, followUpSource } from '../src/lib/priority-follow-up';

async function main() {
  assert.equal(process.env.NEXT_PUBLIC_PPI_EMULATORS, '1', 'Émulateurs locaux requis.');
  const { db, auth } = await import('../src/lib/firebase');
  const { addClasse } = await import('../src/lib/classes-repository');
  const { getInterviewDraft, saveInterviewDraft } = await import('../src/lib/interview-draft-repository');
  const { addStudent, createUlisRevision, getStudent, recordPriorityFollowUp, saveDiagnosticPreparation, savePriorityFollowUp, updateUlisCells } = await import('../src/lib/students-repository');
  const { user } = await createUserWithEmailAndPassword(auth, `ppi-${randomUUID()}@test.invalid`, randomUUID());
  const classe = await addClasse({ name: 'Classe fictive', teacherName: 'Enseignant fictif' }, user.uid);
  const ownStudents = query(collection(db, 'students'), where('userId', '==', user.uid));
  try {
    const formData = {
      firstName: 'Camille', lastName: 'Test', classId: classe.id,
      birthDate: undefined, sex: undefined, mdphNotificationExpiration: undefined,
      familyContacts: [{ title: 'Parent', name: 'Contact fictif', email: undefined, city: 'Lille' }],
    };
    await assert.rejects(() => addStudent({ ...formData, classId: randomUUID() }, user.uid), { name: 'StudentClassUnavailable' });
    assert.equal((await getDocs(ownStudents)).size, 0);
    const addedId = await addStudent(formData, user.uid);
    const snapshot = await getDocs(ownStudents);
    assert.equal(snapshot.size, 1);
    const saved = snapshot.docs[0].data();
    assert.equal(saved.classId, classe.id);
    assert.ok(!('avatarUrl' in saved));
    assert.ok(!('birthDate' in saved) && !('sex' in saved) && !('mdphNotificationExpiration' in saved));
    assert.deepEqual(saved.familyContacts, [{ title: 'Parent', name: 'Contact fictif', city: 'Lille' }]);
    const id = snapshot.docs[0].id;
    assert.equal(id, addedId);
    await updateUlisCells(id, { langue_2_1: 'Observation déjà validée.' }, true);
    await assert.rejects(() => updateUlisCells(id, {
      langue_2_1: 'Tentative de remplacement.', langue_2_2: 'Seconde observation.',
    }, true), { name: 'UlisCellAlreadyFilled' });
    assert.deepEqual((await getDocs(ownStudents)).docs[0].data().ulis2018, {
      langue_2_1: 'Observation déjà validée.',
    });
    const draft = {
      version: 1 as const, revision: randomUUID(),
      choice: { mode: 'priority' as const, domain: 'Lecture', lineKey: 'revision1_plan_1_1' },
      deferred: ['analyse_2_3'], state: {
        stage: 'questions' as const, narrative: 'Récit fictif.',
        question: { key: 'langue_2_2', draft: {
          answer: 'Réponse à reprendre.', followUp: 'Quelle aide ?', teaching: '', history: [], proposal: null,
        } },
      },
    };
    assert.equal(await getInterviewDraft(id), null);
    await saveInterviewDraft(id, draft, null);
    assert.deepEqual(await getInterviewDraft(id), draft);
    await assert.rejects(() => saveInterviewDraft(id, { ...draft, revision: randomUUID() }, null), {
      name: 'InterviewDraftConflict',
    });
    await assert.rejects(() => saveInterviewDraft(id, null, randomUUID()), { name: 'InterviewDraftConflict' });
    assert.deepEqual(await getInterviewDraft(id), draft);
    const report = { ...draft, revision: randomUUID(), deferred: [...draft.deferred, 'langue_2_2'],
      state: { ...draft.state, question: null, reportedQuestions: [draft.state.question] } };
    await saveInterviewDraft(id, report, draft.revision);
    assert.deepEqual(await getInterviewDraft(id), report);
    await assert.rejects(() => saveInterviewDraft(id, {
      ...report, state: { ...report.state, reportedQuestions: Array.from({ length: 4 }, () => ({
        ...draft.state.question, draft: { ...draft.state.question.draft, answer: 'A'.repeat(30_000) },
      })) },
    }, report.revision), { name: 'InterviewDraftTooLarge' });
    assert.deepEqual(await getInterviewDraft(id), report);
    await saveInterviewDraft(id, null, report.revision);
    assert.equal(await getInterviewDraft(id), null);
    assert.deepEqual((await getDocs(ownStudents)).docs[0].data().ulis2018, {
      langue_2_1: 'Observation déjà validée.',
    });
    await assert.rejects(() => updateUlisCells(id, { entreeUlis: '1er septembre 2026', bilanDate: '31/11/2026' }),
      { name: 'InvalidUlisDate' });
    assert.equal((await getDocs(ownStudents)).docs[0].data().ulis2018.entreeUlis, undefined);
    assert.deepEqual(await updateUlisCells(id, { birthDate: '2014-03-12', entreeUlis: '1er septembre 2026' }, true),
      { birthDate: '12/03/2014', entreeUlis: '01/09/2026' });
    await updateUlisCells(id, { revision1_plan_1_1: 'Garder la consigne visible.', revision1_plan_1_6: 'Le 6 décembre, ajuster la fiche.' });
    const revision = {
      expectedLatest: 1, fromLineKey: 'revision1_plan_1_1', expectedReview: 'Le 6 décembre, ajuster la fiche.',
      domain: 'Lecture', date: '2026-12-07', need: 'Garder la consigne visible.',
    };
    const writes = await Promise.allSettled([createUlisRevision(id, revision), createUlisRevision(id, revision)]);
    assert.equal(writes.filter(write => write.status === 'fulfilled').length, 1);
    const rejected = writes.find(write => write.status === 'rejected');
    assert.match(rejected?.reason.message ?? '', /ajoutée ailleurs/);
    const afterRevision = (await getDocs(ownStudents)).docs[0].data();
    assert.equal(afterRevision.ulis2018.revision2_date, '07/12/2026');
    assert.equal(afterRevision.birthDate, '12/03/2014');
    assert.equal(afterRevision.ulis2018.entreeUlis, '01/09/2026');
    assert.equal(afterRevision.ulis2018.revision1_plan_1_6, revision.expectedReview);
    assert.equal(afterRevision.ulis2018.revision2_plan_1_1, revision.need);
    assert.equal(afterRevision.ulis2018.revision2_plan_1_6, undefined);
    assert.equal(afterRevision.ulis2018.revision3_date, undefined);
    assert.deepEqual(afterRevision.ulisRevisionOrigins.revision2, {
      fromLineKey: revision.fromLineKey, domain: revision.domain, priorReview: revision.expectedReview,
    });
    const domainKey = 'revision2_plan_2_1';
    const competingDomains = [
      { domain: 'Lecture', key: 'langue_2_2', value: 'Perd le fil à un mot nouveau.' },
      { domain: 'Nombres et calcul', key: 'maths_1_1', value: 'Compare les collections en les alignant.' },
    ];
    const domainWrites = await Promise.allSettled(competingDomains.map(({ domain, key, value }) =>
      updateUlisCells(id, { [key]: value }, true, { lineKey: domainKey, domain })));
    const winner = domainWrites.findIndex(write => write.status === 'fulfilled');
    assert.ok(winner >= 0);
    const loser = 1 - winner;
    const conflicting = domainWrites[loser];
    assert.equal(conflicting.status, 'rejected');
    if (conflicting.status === 'rejected') assert.equal(conflicting.reason.name, 'UlisPriorityChanged');
    const afterDomain = (await getDocs(ownStudents)).docs[0].data();
    assert.equal(afterDomain.ulisPriorityDomains[domainKey], competingDomains[winner].domain);
    assert.equal(afterDomain.ulis2018[competingDomains[winner].key], competingDomains[winner].value);
    assert.equal(afterDomain.ulis2018[competingDomains[loser].key], undefined);
    assert.equal(afterDomain.ulisRevisionOrigins.revision2.domain, 'Lecture');
    const readingLine = 'revision2_plan_3_1';
    const priorityCriterion = { lineKey: readingLine, domain: 'Lecture', priorityCriterion: 'readingComprehension' as const };
    await updateUlisCells(id, { [readingLine]: 'Relier deux indices pour expliquer une action.' }, true, priorityCriterion);
    assert.equal((await getStudent(id))?.ulisPriorityCriteria?.[readingLine], 'readingComprehension');
    await assert.rejects(() => updateUlisCells(id, { revision2_plan_3_2: 'Vérifier la fin du mot.' }, true,
        { ...priorityCriterion, expectedDomain: 'Lecture', priorityCriterion: 'readingProfile' }), { name: 'UlisPriorityChanged' });
    await updateUlisCells(id, { revision2_plan_3_2: 'Compter chaque objet une fois.' }, true,
        { lineKey: readingLine, domain: 'Nombres et calcul', expectedDomain: 'Lecture' });
    assert.equal((await getStudent(id))?.ulisPriorityCriteria?.[readingLine], undefined);
    await updateUlisCells(id, { revision2_plan_3_3: 'Dire un mot-nombre en déplaçant chaque objet.' }, true,
        { lineKey: readingLine, domain: 'Nombres et calcul', expectedDomain: 'Nombres et calcul', priorityCriterion: 'countOneToOne' });
    assert.equal((await getStudent(id))?.ulisPriorityCriteria?.[readingLine], 'countOneToOne');
    const { observation, position } = diagnosticCells('countOneToOne');
    await updateUlisCells(id, { [observation.key]: 'Compte un jeton deux fois.' });
    const changes = { [observation.key]: 'Un jeton deux fois sans aide, chaque jeton une fois en les déplaçant.',
      [position.key]: position.options[1] };
    const expected = { [observation.key]: 'Compte un jeton deux fois.', [position.key]: '' };
    await updateUlisCells(id, changes, false, undefined, expected);
    await assert.rejects(() => updateUlisCells(id, { ...changes, [position.key]: position.options[0] }, false, undefined, expected),
      { name: 'UlisCellChanged' });
    const afterDiagnostic = (await getDocs(ownStudents)).docs[0].data().ulis2018;
    assert.equal(afterDiagnostic[observation.key], changes[observation.key]);
    assert.equal(afterDiagnostic[position.key], changes[position.key]);
    const preparation = { task: 'Traiter une petite collection.', comparison: 'Recommencer avec des jetons mélangés.',
      record: 'Relever le geste de pointage.' };
    const otherPreparation = { ...preparation, task: 'Dire deux fois la suite des mots-nombres.' };
    await Promise.all([
      saveDiagnosticPreparation(id, 'countOneToOne', preparation),
      saveDiagnosticPreparation(id, 'countStableOrder', otherPreparation),
    ]);
    assert.deepEqual((await getStudent(id))?.ulisDiagnosticPreparations, {
      countOneToOne: preparation, countStableOrder: otherPreparation,
    });
    await assert.rejects(() => saveDiagnosticPreparation(id, 'countOneToOne', null), { name: 'DiagnosticPreparationChanged' });
    const revisedPreparation = { ...preparation, record: 'Relever le dernier jeton pointé.' };
    await saveDiagnosticPreparation(id, 'countOneToOne', revisedPreparation, preparation);
    await assert.rejects(() => saveDiagnosticPreparation(id, 'countOneToOne', null, preparation),
      { name: 'DiagnosticPreparationChanged' });
    await saveDiagnosticPreparation(id, 'countOneToOne', null, revisedPreparation);
    const afterPreparation = (await getDocs(ownStudents)).docs[0].data();
    assert.deepEqual(afterPreparation.ulisDiagnosticPreparations, { countStableOrder: otherPreparation });
    assert.deepEqual(afterPreparation.ulis2018, afterDiagnostic);
    const assessmentKey = 'revision2_plan_1_5';
    const reviewKey = 'revision2_plan_1_6';
    await updateUlisCells(id, { [assessmentKey]: 'Deux phrases avec la fiche seule.' });
    await assert.rejects(() => updateUlisCells(id, { [reviewKey]: 'Deux phrases lues.' }, true, undefined,
      { [assessmentKey]: 'Deux phrases avec la fiche et un rappel.' }), { name: 'UlisCellChanged' });
    assert.equal((await getDocs(ownStudents)).docs[0].data().ulis2018[reviewKey], undefined);
    await updateUlisCells(id, { [reviewKey]: 'Deux phrases lues avec la fiche seule.' }, true, undefined,
      { [assessmentKey]: 'Deux phrases avec la fiche seule.' });
    const followUpLine = 'revision2_plan_1_1';
    const followUp = { ...preparation, source: followUpSource((await getStudent(id))!, followUpLine)! };
    await savePriorityFollowUp(id, followUpLine, followUp);
    assert.deepEqual(currentPriorityFollowUp((await getStudent(id))!, followUpLine), followUp);
    await assert.rejects(() => savePriorityFollowUp(id, followUpLine, followUp), { name: 'PriorityFollowUpChanged' });
    await updateUlisCells(id, { [assessmentKey]: 'Deux phrases avec la fiche et un rappel.' });
    assert.equal(currentPriorityFollowUp((await getStudent(id))!, followUpLine), undefined);
    await assert.rejects(() => savePriorityFollowUp(id, followUpLine, followUp, followUp), { name: 'PriorityFollowUpChanged' });
    await assert.rejects(() => recordPriorityFollowUp(id, followUpLine, 'L’élève relit la deuxième phrase.', followUp),
      { name: 'PriorityFollowUpChanged' });
    const refreshedFollowUp = { ...followUp, source: followUpSource((await getStudent(id))!, followUpLine)! };
    await savePriorityFollowUp(id, followUpLine, refreshedFollowUp, followUp);
    const recordedFollowUp = 'Le 7 décembre, l’élève relit la deuxième phrase avec la fiche seule.';
    const recordings = await Promise.allSettled([
      recordPriorityFollowUp(id, followUpLine, recordedFollowUp, refreshedFollowUp),
      recordPriorityFollowUp(id, followUpLine, recordedFollowUp, refreshedFollowUp),
    ]);
    assert.equal(recordings.filter(result => result.status === 'fulfilled').length, 1);
    const conflict = recordings.find(result => result.status === 'rejected');
    assert.equal(conflict?.reason.name, 'PriorityFollowUpChanged');
    const followed = (await getStudent(id))!;
    assert.equal(followed.ulis2018?.[reviewKey],
      refreshedFollowUp.source.review + '\n\nObservation de suivi\n' + recordedFollowUp);
    assert.equal(followed.ulisPriorityFollowUps?.[followUpLine], undefined);
    assert.equal(followed.ulis2018?.[assessmentKey], refreshedFollowUp.source.assessment);
    const parallelAssessment = 'Observer la deuxième étape avec le pictogramme.';
    await updateUlisCells(id, { revision2_plan_2_5: parallelAssessment });
    await assert.rejects(() => updateUlisCells(id, {
      revision2_plan_2_4: 'Prévoir une recette comparable en classe.',
      revision2_plan_2_5: 'Relever le geste après un rappel.',
    }, true), { name: 'UlisCellAlreadyFilled' });
    const afterParallelAssessment = (await getStudent(id))!;
    assert.equal(afterParallelAssessment.ulis2018?.revision2_plan_2_4, undefined);
    assert.equal(afterParallelAssessment.ulis2018?.revision2_plan_2_5, parallelAssessment);
    const pupilView = 'Lors de la reprise, l’élève montre la photo placée près de la consigne.';
    const adultView = 'Selon un parent, elle prend le bol après avoir regardé la recette illustrée à la maison.';
    await updateUlisCells(id, { revision2_regards_1_1: pupilView, revision2_regards_1_2: adultView }, true);
    const perspectives = (await getDocs(ownStudents)).docs[0].data().ulis2018;
    assert.equal(perspectives.revision2_regards_1_1, pupilView);
    assert.equal(perspectives.revision2_regards_1_2, adultView);
    assert.equal(perspectives.revision2_regards_2_1, undefined);
    await assert.rejects(() => updateUlisCells(id, { revision2_regards_1_1: adultView }, true), { name: 'UlisCellAlreadyFilled' });
    console.log('OK · ajout d’élève, brouillon, transactions de révision, association de domaine et positionnement.');
  } finally {
    for (const student of (await getDocs(ownStudents)).docs) await deleteDoc(student.ref);
    await deleteDoc(doc(db, 'classes', classe.id));
    await deleteUser(user);
  }
}

main().then(() => process.exit(0)).catch(error => { console.error(error); process.exit(1); });
