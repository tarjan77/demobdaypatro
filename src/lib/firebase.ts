import {initializeApp, getApps, getApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';

// Firebase web configuration identifies this public client; access is enforced by auth and rules.
const app = getApps().length ? getApp() : initializeApp({
  apiKey: 'AIzaSyD1DqEdIJ-05U2KyY_TAGCo_B2zfQb0F-g',
  authDomain: 'birthday-patro.firebaseapp.com',
  projectId: 'birthday-patro',
  storageBucket: 'birthday-patro.firebasestorage.app',
  messagingSenderId: '282163293308',
  appId: '1:282163293308:web:705e841c38e1d6e3c6edf9'
});
export const auth = getAuth(app);
export const db = getFirestore(app);
