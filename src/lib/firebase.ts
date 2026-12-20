import {initializeApp, getApps, getApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';

// Only use a same-origin auth helper on a known deployment with a proxied
// /__/auth route. Other deploy URLs keep the default Firebase popup helper.
const redirectHosts = new Set([
  'birthdaypatro.com',
  'demobdaypatro-git-v03-backend-tarjan-bhandaris-projects.vercel.app',
]);
export const sameOriginGoogleAuth = typeof window !== 'undefined'
  && window.location.protocol === 'https:'
  && redirectHosts.has(window.location.hostname);

// Firebase web configuration identifies this public client; access is enforced by auth and rules.
const app = getApps().length ? getApp() : initializeApp({
  apiKey: 'AIzaSyD1DqEdIJ-05U2KyY_TAGCo_B2zfQb0F-g',
  authDomain: sameOriginGoogleAuth ? window.location.host : 'birthday-patro.firebaseapp.com',
  projectId: 'birthday-patro',
  storageBucket: 'birthday-patro.firebasestorage.app',
  messagingSenderId: '282163293308',
  appId: '1:282163293308:web:705e841c38e1d6e3c6edf9'
});
export const auth = getAuth(app);
export const db = getFirestore(app);
