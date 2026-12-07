import { initializeApp, getApps, getApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { firebaseProjectId } from "./firebase-project";

// La même application Firebase porte la session et les données de PPIManager.
const firebaseConfig = {
  "projectId": firebaseProjectId,
  "appId": "1:254869216152:web:27b247c92bcf8d5144e9ed",
  "storageBucket": "ppimanager.appspot.com",
  "apiKey": "AIzaSyBgrM0H71YvtCHM-9UIKuCpHs0TFvffpHI",
  "authDomain": "ppimanager.firebaseapp.com",
  "messagingSenderId": "254869216152"
};

// Le mode de revue utilise un projet fictif commun à Auth et Firestore.
const localReview = process.env.NEXT_PUBLIC_PPI_EMULATORS === '1';
const demoName = 'ppi-local-review';
const existingDemo = getApps().find(a => a.name === demoName);
const demoApp = localReview ? existingDemo ?? initializeApp({
  projectId: firebaseProjectId,
  apiKey: 'demo-key',
  appId: 'demo-ppi-review',
}, demoName) : undefined;

// App principale (par défaut) pour les données PPIManager.
const app = demoApp ?? (getApps().some(a => a.name === "[DEFAULT]") ? getApp() : initializeApp(firebaseConfig));
const db = getFirestore(app);
const auth = getAuth(app);

if (demoApp && !existingDemo) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099');
}
// E-mails d'authentification (réinitialisation de mot de passe...) en français.
auth.languageCode = "fr";

export { db, auth };
