// Firebase Web SDK configuration for CODEX ACADEMY.
// Firebase web config is public by design. Protect data with Firestore Security Rules.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, collection, query, orderBy, limit, getDocs, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDJc6zIeaitn9wc9L2vnlSaARVN1h73o5s",
  authDomain: "codex-academy-com.firebaseapp.com",
  projectId: "codex-academy-com",
  storageBucket: "codex-academy-com.firebasestorage.app",
  messagingSenderId: "851129703839",
  appId: "1:851129703839:web:e0996803157d769742b1aa",
  measurementId: "G-THEM3PV36V"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const authApi = { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, signOut, updateProfile };
export const dbApi = { doc, getDoc, setDoc, collection, query, orderBy, limit, getDocs, serverTimestamp };
isSupported().then(ok => ok ? getAnalytics(app) : null).catch(() => null);
