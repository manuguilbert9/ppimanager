// Exécuter avec firebase emulators:exec --only firestore --project demo-ppi-review.
import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query, setDoc, updateDoc, where } from 'firebase/firestore';

async function main() {
  const host = process.env.FIRESTORE_EMULATOR_HOST?.split(':');
  assert.ok(host && ['localhost', '127.0.0.1'].includes(host[0]), 'Émulateur local requis.');
  const apps = ['owner', 'other', 'guest'].map(name => initializeApp({ projectId: 'demo-ppi-review' }, name));
  const [owner, other, guest] = apps.map(app => {
    const db = getFirestore(app);
    connectFirestoreEmulator(db, host[0], Number(host[1]), app.name === 'guest' ? undefined : { mockUserToken: { sub: app.name } });
    return db;
  });
  const denied = (error: unknown) => (error as { code: string }).code === 'permission-denied';
  try {
    for (const name of ['students', 'classes', 'groups', 'library']) {
      const owned = doc(collection(owner, name));
      await setDoc(owned, { userId: 'owner', sample: true });
      const theirs = doc(other, owned.path);
      assert.equal((await getDocs(query(collection(owner, name), where('userId', '==', 'owner')))).size, 1);
      await assert.rejects(getDoc(doc(guest, owned.path)), denied);
      await assert.rejects(getDoc(theirs), denied);
      await assert.rejects(updateDoc(theirs, { sample: false }), denied);
      await assert.rejects(setDoc(doc(collection(other, name)), { userId: 'owner' }), denied);
      await assert.rejects(updateDoc(owned, { userId: 'other' }), denied);
      await assert.rejects(deleteDoc(theirs), denied);
      await updateDoc(owned, { sample: false });
      await deleteDoc(owned);
    }
    console.log('OK · lectures, créations et modifications isolées par compte sur les 4 collections.');
  } finally { await Promise.all(apps.map(deleteApp)); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
