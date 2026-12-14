import "server-only";

import type { DecodedIdToken } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";

import { USERS_COLLECTION } from "@/lib/auth/constants";
import { getAdminDb } from "@/lib/firebase/admin";

/**
 * Creates the host's `users/{uid}` profile on first sign-in and refreshes the
 * identity fields on later sign-ins. Custom fields (username, timezone,
 * availability) are preserved because every write is merged.
 */
export async function ensureHostProfile(decoded: DecodedIdToken): Promise<void> {
  const ref = getAdminDb().collection(USERS_COLLECTION).doc(decoded.uid);
  const snapshot = await ref.get();

  const profile = {
    uid: decoded.uid,
    email: decoded.email ?? null,
    displayName: decoded.name ?? null,
    photoURL: decoded.picture ?? null,
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (!snapshot.exists) {
    await ref.set(
      {
        ...profile,
        createdAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return;
  }

  await ref.set(profile, { merge: true });
}
