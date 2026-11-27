"use client";

import { ArrowRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { SessionSummary } from "@/lib/types";

/** Offers to pick up the most recent unfinished interview, so leaving a round is never a loss. */
export function ContinueBanner() {
  const { user, loading, getIdToken } = useAuth();
  const [session, setSession] = useState<SessionSummary | null>(null);

  const uid = user?.uid;
  useEffect(() => {
    if (loading || !uid) {
      setSession(null);
      return;
    }
    let active = true;
    apiFetch<SessionSummary[]>("/dashboard/my-sessions?limit=10", { getIdToken })
      .then((sessions) => {
        if (active) setSession(sessions.find((item) => item.resumable) ?? null);
      })
      .catch(() => {
        // The banner is a convenience. Staying silent is better than showing an error on the home page.
        if (active) setSession(null);
      });
    return () => {
      active = false;
    };
    // getIdToken changes identity on every auth render; the user id is the real trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, uid]);

  if (!session) return null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 rounded-[1.4rem] border border-[rgba(176,236,112,0.8)] bg-[rgba(176,236,112,0.18)] px-5 py-4" role="region" aria-label="Unfinished interview">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/70 text-[var(--color-primary-dark)]">
          <RotateCcw className="h-4 w-4" strokeWidth={2.2} />
        </span>
        <div>
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">You have an unfinished interview</p>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {session.topic} · {session.answeredCount} of {session.totalQuestions} answered
          </p>
        </div>
      </div>
      <Link href={`/interview?session=${encodeURIComponent(session.sessionId)}`} className="primary-btn">
        Continue
        <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
      </Link>
    </div>
  );
}
