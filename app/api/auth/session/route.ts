import { ensureHostProfile } from "@/lib/auth/profile";
import {
  SESSION_AUTH_MAX_AGE_MS,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/constants";
import { clearSessionCookie, createSessionCookie } from "@/lib/auth/session";
import { getAdminAuth } from "@/lib/firebase/admin";

const noStoreHeaders = { "Cache-Control": "no-store" };

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return true;
  }

  try {
    const originHost = new URL(origin).host;
    const requestHost = request.headers.get("host");

    // Behind some proxies request.url can contain an internal host, so trust
    // the Host header when it is present.
    return requestHost
      ? originHost === requestHost
      : originHost === new URL(request.url).host;
  } catch {
    return false;
  }
}

async function readIdToken(request: Request): Promise<string | null> {
  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || !("idToken" in body)) {
      return null;
    }

    const { idToken } = body as { idToken?: unknown };
    return typeof idToken === "string" && idToken.length > 0 ? idToken : null;
  } catch {
    return null;
  }
}

function isFirebaseAuthError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    String((error as { code: unknown }).code).startsWith("auth/")
  );
}

/**
 * Exchanges a Firebase client ID token for an HttpOnly session cookie.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403, headers: noStoreHeaders },
    );
  }

  const idToken = await readIdToken(request);
  if (!idToken) {
    return Response.json(
      { error: "A Firebase ID token is required." },
      { status: 400, headers: noStoreHeaders },
    );
  }

  try {
    const auth = getAdminAuth();
    const decoded = await auth.verifyIdToken(idToken, true);

    // Prevent exchanging a stale token for a fresh long-lived session.
    const authAge = Date.now() - decoded.auth_time * 1000;
    if (authAge > SESSION_AUTH_MAX_AGE_MS) {
      return Response.json(
        { error: "Please sign in again to continue." },
        { status: 401, headers: noStoreHeaders },
      );
    }

    await ensureHostProfile(decoded);
    await createSessionCookie(idToken);

    return Response.json(
      { ok: true, uid: decoded.uid },
      { headers: noStoreHeaders },
    );
  } catch (error) {
    console.error("[auth/session] Failed to create a session cookie:", error);

    if (isFirebaseAuthError(error)) {
      return Response.json(
        { error: "Your sign-in could not be verified. Please sign in again." },
        { status: 401, headers: noStoreHeaders },
      );
    }

    return Response.json(
      { error: "Could not create a session. Please try again." },
      { status: 500, headers: noStoreHeaders },
    );
  }
}

/**
 * Clears the session cookie. The client must also call Firebase signOut().
 */
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403, headers: noStoreHeaders },
    );
  }

  await clearSessionCookie();

  return Response.json(
    { ok: true, cleared: SESSION_COOKIE_NAME },
    { headers: noStoreHeaders },
  );
}
