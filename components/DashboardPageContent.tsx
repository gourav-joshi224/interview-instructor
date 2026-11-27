"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DashboardClient } from "@/components/DashboardClient";
import { LoadingScreen } from "@/components/LoadingScreen";
import { ApiError, apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { SessionSummary } from "@/lib/types";

export function DashboardPageContent() {
  const { user, loading: authLoading, getIdToken, signIn } = useAuth();
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const uid = user?.uid;
  useEffect(() => {
    if (authLoading || !uid) return;
    let active = true;
    setError("");
    setSessions(null);
    apiFetch<SessionSummary[]>("/dashboard/my-sessions?limit=20", { getIdToken })
      .then((data) => active && setSessions(data))
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof ApiError || requestError instanceof Error ? requestError.message : "Could not load your sessions.");
      });
    return () => {
      active = false;
    };
    // getIdToken is recreated on every render of the auth provider; the user id is the real trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, uid, attempt]);

  if (authLoading) {
    return <LoadingScreen title="Loading dashboard" messages={["Checking your account..."]} />;
  }

  if (!user) {
    return (
      <div className="editor-panel mx-auto max-w-2xl space-y-4 p-8 text-center">
        <p className="section-kicker">Dashboard</p>
        <h1 className="text-type-h2 text-[var(--color-text-primary)]">Sign in to see your progress.</h1>
        <button type="button" className="primary-btn" onClick={() => void signIn()}>
          Sign in with Google
        </button>
      </div>
    );
  }

  if (error) {
    return (
      <div className="editor-panel mx-auto max-w-2xl space-y-4 p-8 text-center" role="alert">
        <h1 className="text-type-h2 text-[var(--color-text-primary)]">Could not load your sessions</h1>
        <p className="text-sm leading-7 text-[var(--color-text-secondary)]">{error}</p>
        <div className="flex justify-center gap-3">
          <button type="button" className="primary-btn" onClick={() => setAttempt((value) => value + 1)}>
            Try again
          </button>
          <Link href="/" className="secondary-btn">
            Back to practice
          </Link>
        </div>
      </div>
    );
  }

  if (sessions === null) {
    return (
      <LoadingScreen
        title="Loading dashboard"
        messages={["Fetching your recent interviews...", "Calculating score trends..."]}
        subtitle="Loading your saved sessions."
      />
    );
  }

  return <DashboardClient sessions={sessions} userName={user.name} />;
}
