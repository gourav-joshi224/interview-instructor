"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Logo } from "@/components/Logo";
import { ScoreTrendChart } from "@/components/ScoreTrendChart";
import { LEVEL_LABEL, summarizeSessions } from "@/lib/dashboard";
import type { SessionSummary } from "@/lib/types";

type DashboardClientProps = {
  sessions: SessionSummary[];
  userName?: string;
};

const formatDate = (value: string | null) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "Date unavailable";
};

function trendText(delta: number | null, count: number) {
  if (count === 0) return "Finish your first interview to start tracking progress.";
  if (delta === null) return "One completed session so far. Complete another to see a trend.";
  if (delta > 0) return `Up ${delta} points since your oldest visible session.`;
  if (delta < 0) return `Down ${Math.abs(delta)} points since your oldest visible session.`;
  return "Holding steady across your recent sessions.";
}

export function DashboardClient({ sessions, userName = "" }: DashboardClientProps) {
  const stats = useMemo(() => summarizeSessions(sessions), [sessions]);
  const weakest = stats.byTopic[0];

  return (
    <div className="space-y-5">
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="surface-card overflow-hidden rounded-[2rem]">
        <div className="bg-gradient-balance-card px-6 py-8 text-[var(--color-text-on-dark)] sm:px-8 lg:px-10">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Logo mode="small" tone="light" ariaLabel="Dashboard" className="h-9 w-9" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">Dashboard</p>
              </div>
              <h1 className="text-type-h1 text-white">{userName ? `Welcome back, ${userName.split(" ")[0]}` : "Your progress"}</h1>
              <p className="max-w-2xl text-sm leading-7 text-white/80">{trendText(stats.trendDelta, stats.completed.length)}</p>
              <div className="flex flex-wrap gap-3 pt-1">
                <div className="dashboard-tile rounded-[1.25rem] px-5 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/58">Completed</p>
                  <p className="numeric-tabular mt-1 text-2xl font-semibold text-white">{stats.completed.length}</p>
                </div>
                <div className="dashboard-tile rounded-[1.25rem] px-5 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/58">Average score</p>
                  <p className="numeric-tabular mt-1 text-2xl font-semibold text-white">{stats.averageScore === null ? "–" : `${stats.averageScore}/100`}</p>
                </div>
                {weakest ? (
                  <div className="dashboard-tile rounded-[1.25rem] px-5 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/58">Needs most work</p>
                    <p className="mt-1 text-2xl font-semibold text-white">{weakest.topic}</p>
                  </div>
                ) : null}
              </div>
            </div>
            <Link href="/" className="primary-btn">
              Start new interview
              <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
            </Link>
          </div>
        </div>
      </motion.div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="editor-panel space-y-4 p-6 sm:p-7">
          <div>
            <p className="section-kicker">Trend</p>
            <h2 className="mt-2 section-title">Recent scores</h2>
          </div>
          {stats.trend.length >= 2 ? (
            <ScoreTrendChart data={stats.trend} />
          ) : (
            <p className="text-sm leading-7 text-[var(--color-text-secondary)]">Complete at least two interviews to see a trend line.</p>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="editor-panel space-y-4 p-6 sm:p-7">
          <div>
            <p className="section-kicker">By topic</p>
            <h2 className="mt-2 section-title">Average score per topic</h2>
          </div>
          {stats.byTopic.length > 0 ? (
            <div className="space-y-4">
              {stats.byTopic.map((item) => (
                <div key={item.topicId} className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-sm text-[var(--color-text-primary)]">
                    <span>
                      {item.topic} <span className="text-[var(--color-text-secondary)]">({item.sessions})</span>
                    </span>
                    <span className="numeric-tabular text-[var(--color-text-secondary)]">{item.average}/100</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-[rgba(65,105,67,0.14)]">
                    <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--color-primary)_0%,var(--color-accent)_100%)]" style={{ width: `${item.average}%` }} />
                  </div>
                </div>
              ))}
              <p className="text-xs text-[var(--color-text-secondary)]">Lowest first, so the top row is where practice helps most.</p>
            </div>
          ) : (
            <p className="text-sm leading-7 text-[var(--color-text-secondary)]">Topic averages appear after your first completed interview.</p>
          )}
        </motion.div>
      </div>

      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="editor-panel space-y-4 p-6 sm:p-7">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="section-kicker">History</p>
            <h2 className="mt-2 section-title">Your last {sessions.length || 20} sessions</h2>
          </div>
        </div>
        {sessions.length > 0 ? (
          <ul className="grid gap-3">
            {sessions.map((session) => (
              <li key={session.sessionId} className="soft-card flex flex-wrap items-center justify-between gap-4 rounded-[1.25rem] p-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                    {session.topic} · {LEVEL_LABEL[session.level]}
                  </p>
                  <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                    {session.status === "completed" || !session.resumable
                      ? `${session.totalQuestions} questions`
                      : `${session.answeredCount} of ${session.totalQuestions} answered`}{" "}
                    · {formatDate(session.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`numeric-tabular rounded-full px-3 py-1 text-sm font-semibold ${
                      session.overallScore === null ? "bg-[rgba(65,105,67,0.1)] text-[var(--color-text-secondary)]" : "bg-[rgba(176,236,112,0.18)] text-[var(--color-primary-dark)]"
                    }`}
                  >
                    {session.overallScore === null ? "Unfinished" : `${session.overallScore}/100`}
                  </span>
                  {session.resumable ? (
                    <Link href={`/interview?session=${encodeURIComponent(session.sessionId)}`} className="primary-btn !min-h-10 !px-4 text-sm">
                      Continue
                      <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                    </Link>
                  ) : session.status === "completed" ? (
                    <Link href={`/interview?session=${encodeURIComponent(session.sessionId)}`} className="secondary-btn !min-h-10 !px-4 text-sm">
                      View report
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm leading-7 text-[var(--color-text-secondary)]">No sessions yet. Start your first interview to see your history here.</p>
        )}
      </motion.div>
    </div>
  );
}
