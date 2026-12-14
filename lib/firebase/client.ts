import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
} as const;

const requiredConfigKeys = Object.keys(
  firebaseConfig,
) as Array<keyof typeof firebaseConfig>;

let clientApp: FirebaseApp | null = null;
let clientAuth: Auth | null = null;

/**
 * Returns the singleton Firebase Web SDK app, initializing it on first use.
 * Kept lazy so importing this module during SSR does not touch browser APIs.
 */
export function getFirebaseApp(): FirebaseApp {
  if (clientApp) {
    return clientApp;
  }

  const missing = requiredConfigKeys.filter((key) => !firebaseConfig[key]);
  if (missing.length > 0) {
    throw new Error(
      `Missing Firebase client configuration: ${missing.join(", ")}. ` +
        "Copy .env.example to .env.local and fill in the NEXT_PUBLIC_FIREBASE_* values.",
    );
  }

  clientApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return clientApp;
}

/**
 * Firebase Authentication for the browser.
 * Only call this from Client Components or event handlers.
 */
export function getFirebaseAuth(): Auth {
  clientAuth ??= getAuth(getFirebaseApp());
  return clientAuth;
}
