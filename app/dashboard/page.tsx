import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { requireHost } from "@/lib/auth/session";

import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Manage your availability and booking links.",
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const host = await requireHost();
  const name = host.displayName ?? host.email ?? "Host";
  const initials = getInitials(name);

  return (
    <main className="flex-1 bg-zinc-50 px-6 py-10 dark:bg-black">
      <div className="mx-auto w-full max-w-5xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-zinc-900 text-sm font-semibold text-white dark:bg-white dark:text-zinc-900">
              P
            </span>
            <span className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Promofy Booking
            </span>
          </Link>
          <SignOutButton />
        </header>

        <section className="flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-zinc-900 text-lg font-semibold text-white dark:bg-white dark:text-zinc-900">
              {initials}
            </span>
            <div>
              <p className="text-sm text-zinc-500">Signed in as</p>
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                {name}
              </h1>
              {host.email ? (
                <p className="text-sm text-zinc-500">{host.email}</p>
              ) : null}
            </div>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              host.needsOnboarding
                ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
            }`}
          >
            {host.needsOnboarding ? "Profile incomplete" : "Profile active"}
          </span>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <Stat label="Email" value={host.email ?? "Not provided"} />
          <Stat
            label="Username"
            value={host.username ? `@${host.username}` : "Not set"}
          />
          <Stat label="Timezone" value={host.timezone ?? "Not set"} />
        </section>

        {host.needsOnboarding ? (
          <section className="rounded-3xl border border-dashed border-zinc-300 bg-white/60 p-8 dark:border-zinc-700 dark:bg-zinc-950/60">
            <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Finish your host profile
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-zinc-500">
              Add a username and timezone so guests can find you and book the
              right times. This is the last step before you can publish your
              booking link.
            </p>
          </section>
        ) : (
          <section className="rounded-3xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Your host profile is ready
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-zinc-500">
              Your username and timezone are set. Next, add availability and
              event types to start accepting bookings.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
        {label}
      </p>
      <p className="mt-2 truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
        {value}
      </p>
    </div>
  );
}

function DashboardFallback() {
  return (
    <main className="flex-1 bg-zinc-50 px-6 py-10 dark:bg-black">
      <div className="mx-auto w-full max-w-5xl animate-pulse space-y-8">
        <div className="h-9 w-52 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-40 rounded-3xl bg-zinc-200 dark:bg-zinc-800" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-24 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-24 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-24 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="h-36 rounded-3xl bg-zinc-200 dark:bg-zinc-800" />
      </div>
    </main>
  );
}

function getInitials(value: string): string {
  const parts = value.split(/[\s@._-]+/).filter(Boolean);
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return initials || "H";
}
