// Firebase connection. Owner: Abhijith.
// Paste the config from Firebase console → Project settings → Your apps → Web app.
// These values are NOT secret passwords: Firebase web config is meant to ship with the app.
// Access is controlled by the Firestore security rules (see docs/FIREBASE.md).
//
// If the config is left empty, the app falls back to "same browser" mode
// (groups saved in localStorage, joining only works across tabs on one computer).
import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
}

export const firebaseEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

export const firestore = firebaseEnabled ? getFirestore(initializeApp(firebaseConfig)) : null
