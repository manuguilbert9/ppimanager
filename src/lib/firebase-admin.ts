import 'server-only';

import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { firebaseProjectId } from './firebase-project';

export async function verifiedUid(token: string): Promise<string> {
  if (!token || process.env.FIREBASE_AUTH_EMULATOR_HOST) throw new Error('Session invalide.');
  const name = 'ppimanager-session';
  const app = getApps().find(a => a.name === name) ?? initializeApp({ projectId: firebaseProjectId }, name);
  return (await getAuth(app).verifyIdToken(token)).uid;
}
