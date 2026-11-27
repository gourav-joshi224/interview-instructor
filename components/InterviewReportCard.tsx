"use client";

import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, CircleDashed, CircleX } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { LearningResourceCard } from "@/components/LearningResourceCard";
import { RichText } from "@/components/RichText";
import { Logo } from "@/components/Logo";
import { getSessionScores, type RetryParams } from "@/lib/local-history";
import { stripRichText } from "@/lib/rich-text";
import type { FinishResponse, Level, PointVerdict, Readiness } from "@/lib/types";

type InterviewReportCardProps = {
  report: FinishResponse;
  onRetryWeakAreas?: (params: RetryParams) => void;
};

const LEVEL_LABEL: Record<Level, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };
const LEVEL_ORDER: Level[] = ["beginner", "intermediate", "advanced"];

const READINESS: Record<Readiness, { label: string; note: string }> = {
  not_ready: { label: "Not ready yet", note: "Most key points were missed. Review the fundamentals below, then retry." },
  developing: { label: "Developing", note: "You know parts of this. The gaps below are the fastest wins." },
  interview_ready: { label: "Interview ready", note: "Solid answers overall. Tighten the weak areas to stand out." },
  strong: { label: "Strong", note: "You covered nearly everything. Consider the next level up." },
};

const VERDICT_STYLE: Record<PointVerdict, { label: string; icon: typeof CheckCircle2; color: string }> = {
  covered: { label: "Covered", icon: CheckCircle2, color: "text-[var(--color-primary)]" },
  partial: { label: "Partly covered", icon: CircleDashed, color: "text-[#b7791f]" },
  missed: { label: "Missed", icon: CircleX, color: "text-[var(--color-danger)]" },
};

function ListSection({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <section className="space-y-3">
      <p className="section-kicker">{title}</p>
      {items.length > 0 ? (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item} className="soft-card rounded-[1.1rem] px-4 py-3 text-sm leading-6 text-[var(--color-text-primary)]">
              {item}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-[var(--color-text-secondary)]">{empty}</p>
      )}
    </section>
  );
}

export function InterviewReportCard({ report, onRetryWeakAreas }: InterviewReportCardProps) {
  const { report: summary, questionResults, answers } = report;
  const scoreHistory = useMemo(() => getSessionScores(report.topicId), [report.topicId]);
  const readiness = READINESS[summary.readiness] ?? READINESS.developing;

  const isResume = report.mode === "resume";

  // A resume session mixes topics, so "retry" goes back to the weakest one instead of the whole mix.
  const weakestTopicId = useMemo(() => {
    if (!isResume) return null;
    const totals = new Map<string, number[]>();
    for (const result of questionResults) totals.set(result.topicId, [...(totals.get(result.topicId) ?? []), result.score]);
    const averages = [...totals.entries()].map(([id, scores]) => [id, scores.reduce((sum, score) => sum + score, 0) / scores.length] as const);
    return averages.sort((left, right) => left[1] - right[1])[0]?.[0] ?? null;
  }, [isResume, questionResults]);

  const focus = useMemo(() => {
    const scoped = weakestTopicId ? questionResults.filter((result) => result.topicId === weakestTopicId) : questionResults;
    const fromQuestions = [...scoped]
      .sort((left, right) => left.score - right.score)
      .filter((result) => result.score < 70)
      .map((result) => result.concept);
    // Weak areas are session-wide and cannot be tied to one topic, so they only guide single-topic retries.
    const sessionWide = isResume ? [] : summary.weakAreas;
    return [...new Set([...sessionWide, ...fromQuestions].map((item) => item.trim()).filter(Boolean))].slice(0, 3);
  }, [questionResults, summary.weakAreas, weakestTopicId, isResume]);

  const retryTopic = isResume ? weakestTopicId : report.topicId || report.topic;
  const retryParams: RetryParams = {
    topic: retryTopic ?? report.topicId,
    level: report.level,
    totalQuestions: Math.min(report.totalQuestions, 5),
    focus,
  };

  const nextLevel =
    !isResume && summary.overallScore >= 80 && report.level !== "advanced"
      ? LEVEL_ORDER[LEVEL_ORDER.indexOf(report.level) + 1]
      : null;

  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="flex w-full flex-col gap-5">
      <div className="surface-card overflow-hidden rounded-[2rem]">
        <div className="bg-gradient-balance-card px-6 py-8 text-[var(--color-text-on-dark)] sm:px-8 lg:px-10">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px] xl:items-center">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Logo mode="small" tone="light" ariaLabel="Interview report" className="h-9 w-9" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">Interview report</p>
              </div>
              <h1 className="text-type-h1 text-white">
                {report.topic} · {LEVEL_LABEL[report.level]}
              </h1>
              <p className="text-sm font-semibold text-[var(--color-accent)]">{readiness.label}</p>
              <p className="max-w-2xl text-sm leading-7 text-white/80">{readiness.note}</p>
            </div>
            <div className="dashboard-tile rounded-[1.5rem] px-6 py-5 text-center">
              <p className="section-kicker !text-white/72">Overall score</p>
              <p className="numeric-tabular mt-3 text-[2.8rem] font-bold leading-none text-white">
                {summary.overallScore}
                <span className="ml-1 text-lg text-white/70">/100</span>
              </p>
              {scoreHistory.length >= 2 ? (
                <p className="mt-3 text-xs text-white/70">Recent: {scoreHistory.map((entry) => entry.score).join(" → ")}</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="editor-panel space-y-4 p-6">
          <p className="section-kicker">Skill breakdown</p>
          <div className="space-y-3">
            {summary.skillBreakdown.map((item) => (
              <div key={item.skill} className="space-y-2">
                <div className="flex items-center justify-between gap-3 text-sm text-[var(--color-text-primary)]">
                  <span>{item.skill}</span>
                  <span className="numeric-tabular shrink-0 text-[var(--color-text-secondary)]">{item.score}/10</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-[rgba(65,105,67,0.14)]">
                  <div
                    className="h-full rounded-full bg-[linear-gradient(90deg,var(--color-primary)_0%,var(--color-accent)_100%)]"
                    style={{ width: `${Math.max(0, Math.min(100, item.score * 10))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="editor-panel space-y-5 p-6">
          <ListSection title="Strengths" items={summary.strengths} empty="No clear strengths yet. Answer in more detail to show what you know." />
          <ListSection title="Revisit these" items={summary.weakAreas} empty="No weak areas flagged." />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="editor-panel space-y-3 p-6">
          <p className="section-kicker">Technical feedback</p>
          <p className="text-sm leading-7 text-[var(--color-text-primary)]">{summary.technicalFeedback}</p>
        </div>
        <div className="editor-panel space-y-3 p-6">
          <p className="section-kicker">Communication</p>
          <p className="text-sm leading-7 text-[var(--color-text-primary)]">{summary.communicationFeedback}</p>
        </div>
      </div>

      <div className="editor-panel space-y-3 p-6">
        <p className="section-kicker">Improvement plan</p>
        <p className="whitespace-pre-wrap text-sm leading-7 text-[var(--color-text-primary)]">{summary.improvementPlan}</p>
      </div>

      <div className="editor-panel space-y-4 p-6">
        <p className="section-kicker">Question by question</p>
        <div className="space-y-3">
          {questionResults.map((result, index) => {
            const answered = answers[index];
            return (
              <details key={result.questionId} className="soft-card group rounded-[1.1rem]" open={result.score < 50 && index === 0}>
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-4 py-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-text-secondary)]">
                      {index + 1}. {result.subtopic}
                    </p>
                    <p className="mt-1 line-clamp-2 text-sm font-medium leading-6 text-[var(--color-text-primary)]">
                      {stripRichText(answered?.question ?? "")}
                    </p>
                  </div>
                  <span className="numeric-tabular shrink-0 rounded-full bg-[rgba(176,236,112,0.18)] px-3 py-1 text-sm font-semibold text-[var(--color-primary-dark)]">
                    {result.score}/100
                  </span>
                </summary>
                <div className="space-y-4 border-t border-[rgba(65,105,67,0.12)] px-4 py-4">
                  <div className="rounded-xl bg-white/60 p-4 text-[15px] leading-7 text-[var(--color-text-primary)]">
                    <RichText text={answered?.question ?? ""} variant="question" />
                  </div>
                  <div>
                    <p className="section-kicker">Key points</p>
                    <ul className="mt-2 space-y-2">
                      {result.points.map((point) => {
                        const style = VERDICT_STYLE[point.verdict];
                        const Icon = style.icon;
                        return (
                          <li key={point.point} className="flex items-start gap-2 text-sm leading-6 text-[var(--color-text-primary)]">
                            <Icon className={`mt-1 h-4 w-4 shrink-0 ${style.color}`} strokeWidth={2.2} aria-label={style.label} />
                            <span><RichText text={point.point} /></span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <p className="text-sm leading-7 text-[var(--color-text-primary)]"><RichText text={result.feedback.explanationForUser} /></p>
                  {result.misconceptions.length > 0 ? (
                    <div>
                      <p className="section-kicker">Things to correct</p>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-[var(--color-text-primary)]">
                        {result.misconceptions.map((item) => (
                          <li key={item}><RichText text={item} /></li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {answered?.answer && answered.answer !== "[skipped]" ? (
                    <div>
                      <p className="section-kicker">Your answer</p>
                      <p className="mt-2 whitespace-pre-wrap rounded-xl bg-white/60 p-3 text-sm leading-6 text-[var(--color-text-secondary)]">{answered.answer}</p>
                    </div>
                  ) : null}
                  {result.idealAnswer ? (
                    <div>
                      <p className="section-kicker">Model answer</p>
                      <div className="mt-2 whitespace-pre-wrap rounded-xl bg-[rgba(176,236,112,0.14)] p-3 text-sm leading-7 text-[var(--color-text-primary)]"><RichText text={result.idealAnswer} /></div>
                    </div>
                  ) : null}
                </div>
              </details>
            );
          })}
        </div>
      </div>

      {summary.learningResources.length > 0 ? (
        <div className="editor-panel p-6">
          <p className="section-kicker">Study material</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {summary.learningResources.map((resource) => (
              <LearningResourceCard key={resource.url} resource={resource} />
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/dashboard" className="secondary-btn">
          Open dashboard
        </Link>
        <div className="flex flex-wrap gap-3">
          {onRetryWeakAreas && focus.length > 0 && retryTopic ? (
            <button type="button" className="secondary-btn" onClick={() => onRetryWeakAreas(retryParams)}>
              Retry weak areas ({focus.join(", ")})
            </button>
          ) : null}
          {nextLevel && onRetryWeakAreas ? (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => onRetryWeakAreas({ ...retryParams, level: nextLevel, focus: [] })}
            >
              Try {LEVEL_LABEL[nextLevel]}
            </button>
          ) : null}
          <Link href="/" className="primary-btn">
            New interview
            <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
