'use client';

import { deleteField, doc, getDoc, onSnapshot, runTransaction } from 'firebase/firestore';
import { auth, db } from './firebase';
import { interviewDraftSchema, type InterviewDraft } from './interview-draft';

export type InterviewDraftRead = { status: 'loading' | 'error' } | { status: 'ready'; draft: InterviewDraft | null };

function parseDraft(raw: unknown) {
  return raw === undefined ? null : interviewDraftSchema.parse(raw);
}

export async function getInterviewDraft(studentId: string): Promise<InterviewDraft | null> {
  const snapshot = await getDoc(doc(db, 'students', studentId));
  if (!snapshot.exists()) throw new Error('Fiche élève introuvable.');
  return parseDraft(snapshot.get('interviewDraft'));
}

export function watchInterviewDraft(studentId: string, onDraft: (draft: InterviewDraft | null) => void, onError: () => void) {
  const ref = doc(db, 'students', studentId);
  return onSnapshot(ref, { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.hasPendingWrites || (!snapshot.exists() && snapshot.metadata.fromCache)) return;
    const userId = auth.currentUser?.uid;
    if (!userId || (snapshot.exists() && snapshot.get('userId') !== userId)) {
      onError();
      return;
    }
    try {
      onDraft(parseDraft(snapshot.get('interviewDraft')));
    } catch {
      onError();
    }
  }, onError);
}

/** Transaction séparée des cellules validées. Deux sessions ne peuvent pas écraser le même brouillon. */
export async function saveInterviewDraft(studentId: string, value: InterviewDraft | null, expectedRevision: string | null) {
  const parsed = value === null ? null : interviewDraftSchema.safeParse(value);
  if (parsed && !parsed.success) {
    const error = new Error('Le brouillon dépasse la taille enregistrable. Vous pouvez raccourcir ou valider une réponse avant de réessayer.');
    error.name = 'InterviewDraftTooLarge';
    throw error;
  }
  const draft = parsed ? parsed.data : deleteField();
  const ref = doc(db, 'students', studentId);
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Fiche élève introuvable.');
    const previous = snapshot.get('interviewDraft');
    if ((previous?.revision ?? null) !== expectedRevision) {
      const conflict = new Error('Le brouillon a été modifié dans une autre session. Actualisez la fiche pour retrouver la version enregistrée.');
      conflict.name = 'InterviewDraftConflict';
      throw conflict;
    }
    transaction.update(ref, { interviewDraft: draft });
  });
}
