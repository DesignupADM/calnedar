import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { DecodedIdToken } from "firebase-admin/auth";

import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  USERS_COLLECTION,
} from "@/lib/auth/constants";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";

const secureCookie = process.env.NODE_ENV === "production";

export async function createSessionCookie(idToken: string): Promise<void> {
  const sessionCookie = await getAdminAuth().createSessionCookie(idToken, {
    expiresIn: SESSION_MAX_AGE_SECONDS * 1000,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, sessionCookie, {
    httpOnly: true,
    secure: secureCookie,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: secureCookie,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export type CurrentHost = {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  username: string | null;
  timezone: string | null;
  needsOnboarding: boolean;
};

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

/**
 * Verifies the HttpOnly session cookie with the Admin SDK (including the
 * revocation check) and loads the host's Firestore profile.
 *
 * This is the Data Access Layer entry point. Call it from every protected
 * Server Component, Server Action, and Route Handler instead of trusting the
 * proxy or client-side auth state.
 */
export const getCurrentHost = cache(async (): Promise<CurrentHost | null> => {
  const sessionCookie = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) {
    return null;
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await getAdminAuth().verifySessionCookie(sessionCookie, true);
  } catch {
    return null;
  }

  const snapshot = await getAdminDb()
    .collection(USERS_COLLECTION)
    .doc(decoded.uid)
    .get();
  const profile = snapshot.data() ?? {};

  const username = readString(profile.username);

  return {
    uid: decoded.uid,
    email: readString(profile.email) ?? decoded.email ?? null,
    displayName: readString(profile.displayName) ?? decoded.name ?? null,
    photoURL: readString(profile.photoURL) ?? decoded.picture ?? null,
    username,
    timezone: readString(profile.timezone),
    needsOnboarding: !username,
  };
});

/**
 * Use in protected pages and Server Actions. Redirects to /login when the
 * session is missing, expired, revoked, or otherwise invalid.
 */
export async function requireHost(): Promise<CurrentHost> {
  const host = await getCurrentHost();
  if (!host) {
    redirect("/login");
  }

  return host;
}
