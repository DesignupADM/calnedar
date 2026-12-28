# Calendar Booking

A Next.js App Router scheduling app with a server-verified Firebase session.

## Authentication architecture

- Firebase Web SDK handles sign-in on the client (Google or email/password).
- `POST /api/auth/session` verifies the Firebase ID token with `firebase-admin`,
  checks that the sign-in is recent, upserts the host profile, and sets an
  `HttpOnly` session cookie.
- `lib/auth/session.ts` is the Data Access Layer. It verifies the cookie with
  `verifySessionCookie(cookie, true)` and loads `users/{uid}` from Firestore.
- `/dashboard` is guarded twice: `proxy.ts` does an optimistic cookie check for
  fast redirects, and `requireHost()` performs the real verification on every
  protected render and mutation.
- `DELETE /api/auth/session` clears the cookie; the client then calls
  `signOut(auth)`.

Public booking pages and guest manage links can stay unauthenticated. Only host
routes and host mutations go through the session.

## Firebase setup

### 1. Environment variables

The Firebase Web SDK config for `promofy-booking` is already in `.env.local`
(ignored by git). Use `.env.example` as the template for other environments.

Never put Admin SDK credentials in a `NEXT_PUBLIC_*` variable.

### 2. Enable sign-in providers

In Firebase Console → **Authentication** → **Sign-in method**, enable:

- **Google**
- **Email/Password**

`localhost` is authorized for local development by default. Add your production
domain under **Authentication** → **Settings** → **Authorized domains**.

### 3. Create Firestore

In Firebase Console → **Firestore Database**, create the default database. The
session route creates and updates `users/{uid}` with the Admin SDK:

```text
users/{uid}
  uid: string
  email: string | null
  displayName: string | null
  photoURL: string | null
  createdAt: timestamp
  updatedAt: timestamp
  username?: string
  timezone?: string
```

All database access currently happens on the server, so client Firestore access
can be denied in security rules.

### 4. Configure Admin SDK credentials

In Firebase Console → **Project settings** → **Service accounts**, click
**Generate new private key**.

Use one of these options in `.env.local`:

**Option A — local file (easiest for development)**

Save the downloaded key as `.secrets/service-account.json` (git-ignored), then:

```bash
GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/project/.secrets/service-account.json
```

**Option B — individual env vars (good for Vercel)**

```bash
FIREBASE_PROJECT_ID=promofy-booking
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@promofy-booking.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

Keep the `\n` escapes from the downloaded JSON when pasting the private key.

**Option C — base64 JSON**

```bash
FIREBASE_SERVICE_ACCOUNT_KEY=<base64 of the entire service account JSON>
```

Restart `next dev` after changing environment variables.

### 5. Run the app

```bash
npm run dev
```

Open [http://localhost:3000/login](http://localhost:3000/login), sign in, and
you will land on the protected `/dashboard`.

## Key files

| File | Purpose |
| --- | --- |
| `lib/firebase/client.ts` | Lazy Firebase Web SDK app and Auth singleton |
| `lib/firebase/admin.ts` | Server-only Admin SDK app, Auth, and Firestore |
| `lib/auth/constants.ts` | Session cookie name and lifetimes |
| `lib/auth/profile.ts` | Upserts the `users/{uid}` profile |
| `lib/auth/session.ts` | Session cookie helpers and `getCurrentHost()` / `requireHost()` |
| `app/api/auth/session/route.ts` | ID token → session cookie exchange and sign-out |
| `app/login/` | Google and email/password sign-in UI |
| `app/dashboard/` | Protected host dashboard |
| `proxy.ts` | Optimistic `/dashboard` redirect for signed-out visitors |

## Security rules for future host mutations

The session check must happen next to the data, not only in the UI. Every host
Server Action and Route Handler should verify the session and resource
ownership:

```ts
import { requireHost } from "@/lib/auth/session";

const host = await requireHost();

const eventType = await getEventType(eventTypeId);
if (!eventType || eventType.hostId !== host.uid) {
  throw new Error("Event type not found.");
}

// Safe to mutate.
```

`getCurrentHost()` also exposes the verified `uid`, so API routes can return
`401` instead of redirecting when the session is invalid.

## Next steps

- Lock down Firestore security rules (all current access is Admin SDK-only).
- Build host onboarding to set `username`, `timezone`, and availability.
- Add event types and ownership-checked Server Actions.
- Add public `/[username]/[eventSlug]` booking pages and token-gated manage links.
