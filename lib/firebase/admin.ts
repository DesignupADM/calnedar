import "server-only";

import {
  applicationDefault,
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

type ServiceAccountCredentials = {
  projectId: string;
  clientEmail: string;
  privateKey: string;
};

const MISSING_CREDENTIALS_MESSAGE =
  "Firebase Admin credentials are missing. Set FIREBASE_CLIENT_EMAIL and " +
  "FIREBASE_PRIVATE_KEY from a service account JSON key, set " +
  "FIREBASE_SERVICE_ACCOUNT_KEY (base64 JSON), or set " +
  "GOOGLE_APPLICATION_CREDENTIALS to a key file. See README.md.";

function normalizePrivateKey(key: string): string {
  return key
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n");
}

function readServiceAccountFromEnv(): ServiceAccountCredentials | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (!raw) {
    return null;
  }

  try {
    const json = raw.startsWith("{")
      ? raw
      : Buffer.from(raw, "base64").toString("utf8");
    const parsed = JSON.parse(json) as {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };

    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
      throw new Error(
        "The service account JSON is missing project_id, client_email, or private_key.",
      );
    }

    return {
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey: normalizePrivateKey(parsed.private_key),
    };
  } catch (error) {
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT_KEY must be a service account JSON document " +
        "or its base64 encoding.",
      { cause: error },
    );
  }
}

function readServiceAccountFromFields(): ServiceAccountCredentials | null {
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!clientEmail || !privateKey) {
    return null;
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();

  if (!projectId) {
    throw new Error(
      "FIREBASE_PROJECT_ID is required when using FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.",
    );
  }

  return {
    projectId,
    clientEmail,
    privateKey: normalizePrivateKey(privateKey),
  };
}

let adminApp: App | null = null;

/**
 * Returns the singleton Firebase Admin app, initializing it on first use.
 * Throws a descriptive error when no server credentials are configured.
 */
export function getAdminApp(): App {
  if (adminApp) {
    return adminApp;
  }

  const existingApps = getApps();
  if (existingApps.length > 0) {
    adminApp = getApp();
    return adminApp;
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const serviceAccount =
    readServiceAccountFromEnv() ?? readServiceAccountFromFields();

  if (!serviceAccount && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.warn(`[firebase-admin] ${MISSING_CREDENTIALS_MESSAGE}`);
  }

  adminApp = serviceAccount
    ? initializeApp({
        projectId: serviceAccount.projectId,
        credential: cert({
          projectId: serviceAccount.projectId,
          clientEmail: serviceAccount.clientEmail,
          privateKey: serviceAccount.privateKey,
        }),
      })
    : initializeApp({
        projectId,
        // Falls back to GOOGLE_APPLICATION_CREDENTIALS or the runtime's
        // workload identity (Cloud Run, App Hosting, etc.).
        credential: applicationDefault(),
      });

  return adminApp;
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}
