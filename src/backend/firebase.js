// Firebase connection. Owner: Abhijith.
// Config from Firebase console → Project settings → Your apps → Web app.
// These values are NOT secret passwords: Firebase web config is meant to ship with the app.
// Access is controlled by the Firestore security rules (see docs/FIREBASE.md).
//
// If the config is left empty, the app falls back to "same browser" mode
// (groups saved in localStorage, joining only works across tabs on one computer).
import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyB6dTr5mRG4S30ZI4W8uG7NieeLofsbr2E',
  authDomain: 'meet-me-halfway-9fa6c.firebaseapp.com',
  projectId: 'meet-me-halfway-9fa6c',
  storageBucket: 'meet-me-halfway-9fa6c.firebasestorage.app',
  messagingSenderId: '787655439790',
  appId: '1:787655439790:web:554f32b91ce398e299843f',
}

export const firebaseEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

export const firestore = firebaseEnabled ? getFirestore(initializeApp(firebaseConfig)) : null