"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronRight,
  Gauge,
  Hash,
  Layers3,
  Sparkles,
  Target,
  TriangleAlert,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { clearActiveSession } from "@/lib/active-session";
import { useAuth } from "@/lib/auth-context";
import { getSessionScores, type RetryParams, type ScoreEntry } from "@/lib/local-history";
import type { Level } from "@/lib/types";
import { useCurriculum } from "@/lib/use-curriculum";

const QUESTION_COUNTS = [
  { value: 3, hint: "Quick check" },
  { value: 5, hint: "Focused round" },
  { value: 10, hint: "Full interview" },
];

const STEP_TITLES = ["Pick your topic", "Set level and focus", "Review and start"] as const;
const STEP_DESCRIPTIONS = [
  "One topic at a time gives clearer, measurable progress.",
  "The level controls how hard the questions are. Subtopics narrow what you get asked.",
  "Check the setup, then start. Questions are written for you when you press start.",
] as const;

type ChoiceCardProps = {
  title: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
};

function ChoiceCard({ title, description, selected, onSelect }: ChoiceCardProps) {
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileTap={{ scale: 0.985 }}
      aria-pressed={selected}
      className={`group relative w-full overflow-hidden rounded-[1.4rem] border p-4 text-left transition-[transform,border-color,background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)] ${
        selected
          ? "border-[rgba(176,236,112,0.95)] bg-[linear-gradient(180deg,rgba(255,255,255,0.96)_0%,rgba(215,226,214,0.92)_100%)] shadow-[0_12px_28px_rgba(20,69,22,0.12)]"
          : "border-[rgba(65,105,67,0.16)] bg-[rgba(255,255,255,0.72)] shadow-[0_4px_16px_rgba(20,69,22,0.04)] hover:-translate-y-0.5 hover:border-[rgba(65,105,67,0.28)] hover:bg-[rgba(255,255,255,0.9)]"
        }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--color-text-primary)]">{title}</p>
          <p className="text-sm leading-6 text-[var(--color-text-secondary)]">{description}</p>
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition ${
            selected
              ? "border-[rgba(20,69,22,0.12)] bg-[rgba(176,236,112,0.34)] text-[var(--color-primary-dark)]"
              : "border-[rgba(65,105,67,0.12)] bg-[var(--color-surface-light)] text-[var(--color-text-secondary)]"
          }`}
          aria-hidden="true"
        >
          {selected ? <Check className="h-4 w-4" strokeWidth={2.2} /> : <ChevronRight className="h-4 w-4" strokeWidth={2.2} />}
        </div>
      </div>
    </motion.button>
  );
}

type InterviewSetupProps = {
  retryParams?: RetryParams | null;
};

export function InterviewSetup({ retryParams = null }: InterviewSetupProps) {
  const router = useRouter();
  const { user, loading, signIn } = useAuth();
  const reduceMotion = useReducedMotion();
  const { curriculum, error: curriculumError, retry: retryCurriculum } = useCurriculum();

  const [step, setStep] = useState(0);
  const [topicId, setTopicId] = useState("");
  const [level, setLevel] = useState<Level | "">("");
  const [subtopicIds, setSubtopicIds] = useState<string[]>([]);
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [lastScore, setLastScore] = useState<ScoreEntry | null>(null);

  const topic = useMemo(() => curriculum?.topics.find((item) => item.id === topicId) ?? null, [curriculum, topicId]);
  const levelInfo = useMemo(() => curriculum?.levels.find((item) => item.id === level) ?? null, [curriculum, level]);
  const focus = retryParams?.focus ?? [];

  useEffect(() => {
    if (!topicId) {
      setLastScore(null);
      return;
    }
    const scores = getSessionScores(topicId);
    setLastScore(scores.length > 0 ? scores[scores.length - 1] : null);
  }, [topicId]);

  // A retry link pre-fills the form once the curriculum is available.
  useEffect(() => {
    if (!retryParams || !curriculum) return;
    const match = curriculum.topics.find(
      (item) => item.id === retryParams.topic || item.label.toLowerCase() === retryParams.topic.toLowerCase(),
    );
    if (match) setTopicId(match.id);
    setLevel(retryParams.level);
    setTotalQuestions(retryParams.totalQuestions);
    setSubtopicIds([]);
    setError("");
    setStep(2);
  }, [retryParams, curriculum]);

  const totalSteps = STEP_TITLES.length;
  const progress = ((step + 1) / totalSteps) * 100;
  const canStart = Boolean(topic && level && totalQuestions);

  const selectTopic = (id: string) => {
    if (id !== topicId) setSubtopicIds([]);
    setTopicId(id);
    setError("");
  };

  const toggleSubtopic = (id: string) => {
    setSubtopicIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const validate = (index: number) => {
    if (index === 0 && !topic) {
      setError("Choose a topic to continue.");
      return false;
    }
    if (index === 1 && !level) {
      setError("Choose a level to continue.");
      return false;
    }
    return true;
  };

  const nextStep = () => {
    setError("");
    if (validate(step)) setStep((current) => Math.min(current + 1, totalSteps - 1));
  };

  const startInterview = async () => {
    if (loading || !canStart || !topic || !level) return;

    if (!user) {
      setError("");
      setSigningIn(true);
      try {
        await signIn();
      } catch {
        setError("Sign in with Google to start your interview.");
        setSigningIn(false);
        return;
      }
      setSigningIn(false);
    }

    setSubmitting(true);
    // A fresh start from the wizard always gets new questions. A refresh on /interview resumes instead.
    clearActiveSession();
    const params = new URLSearchParams({
      topic: topic.id,
      level,
      totalQuestions: String(totalQuestions),
    });
    if (subtopicIds.length > 0) params.set("subtopics", subtopicIds.join(","));
    for (const item of focus) params.append("focus", item);
    router.push(`/interview?${params.toString()}`);
  };

  const summary = [
    { label: "Topic", value: topic?.label ?? "Not chosen", icon: Target },
    { label: "Level", value: levelInfo?.label ?? "Not chosen", icon: Gauge },
    {
      label: "Subtopics",
      value:
        subtopicIds.length === 0
          ? "All subtopics, mixed"
          : (topic?.subtopics.filter((item) => subtopicIds.includes(item.id)).map((item) => item.label).join(", ") ?? ""),
      icon: Layers3,
    },
    { label: "Questions", value: String(totalQuestions), icon: Hash },
  ];

  return (
    <div className="w-full">
      <motion.section
        initial={reduceMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="surface-card min-w-0 overflow-hidden rounded-none border-x-0"
      >
        <div className="relative overflow-hidden bg-gradient-balance-card px-4 py-5 text-[var(--color-text-on-dark)] sm:px-6 sm:py-6 lg:px-8 lg:py-7 xl:px-10">
          <div className="absolute -right-16 -top-20 h-48 w-48 rounded-full bg-[rgba(176,236,112,0.18)] blur-3xl" />
          <div className="relative max-w-4xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/78">
              <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" strokeWidth={2.2} />
              Interview builder
            </div>
            <h2 className="text-type-display tracking-[-0.04em] text-white sm:text-[2.7rem]">
              Practice the interview you actually have.
            </h2>
            <p className="max-w-2xl text-sm leading-6 text-white/78 sm:text-base sm:leading-7">
              Questions are written fresh for your topic and level, then checked for relevance and difficulty before you see them.
            </p>
          </div>
        </div>

        <div className="px-4 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6 xl:px-10">
          <div className="mx-auto max-w-5xl space-y-4 rounded-[1.6rem] border border-[rgba(65,105,67,0.12)] bg-[linear-gradient(180deg,rgba(255,255,255,0.94)_0%,rgba(248,250,246,0.98)_100%)] p-4 shadow-[0_14px_36px_rgba(20,69,22,0.06)] sm:p-5 lg:p-6">
            <ol className="grid gap-2 sm:grid-cols-3">
              {STEP_TITLES.map((title, index) => {
                const active = step === index;
                const complete = step > index;
                return (
                  <li key={title}>
                    <button
                      type="button"
                      onClick={() => index <= step && setStep(index)}
                      aria-current={active ? "step" : undefined}
                      className={`flex w-full min-w-0 items-center gap-3 rounded-[1.2rem] border px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                        active
                        ? "border-[rgba(20,69,22,0.16)] bg-white shadow-[0_8px_20px_rgba(20,69,22,0.08)]"
                          : complete
                            ? "border-[rgba(176,236,112,0.58)] bg-[rgba(176,236,112,0.14)]"
                          : "border-[rgba(65,105,67,0.1)] bg-[rgba(255,255,255,0.8)]"
                        }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          active
                            ? "bg-[var(--color-primary-dark)] text-white"
                            : complete
                              ? "bg-[rgba(176,236,112,0.32)] text-[var(--color-primary-dark)]"
                              : "bg-[var(--color-surface-light)] text-[var(--color-text-secondary)]"
                        }`}
                      >
                        {complete ? <Check className="h-4 w-4" strokeWidth={2.4} /> : index + 1}
                      </span>
                      <span className="text-sm font-semibold text-[var(--color-text-primary)]">{title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="progress-rail" aria-hidden="true">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>

            <div className="space-y-4 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-type-h2 tracking-[-0.015em] text-[var(--color-text-primary)]">{STEP_TITLES[step]}</h3>
                <p className="max-w-xl text-sm leading-6 text-[var(--color-text-secondary)]">{STEP_DESCRIPTIONS[step]}</p>
              </div>

              {focus.length > 0 ? (
                <div className="flex items-start gap-3 rounded-[1.25rem] border border-[rgba(20,69,22,0.1)] bg-[rgba(215,226,214,0.44)] px-4 py-3">
                  <Target className="mt-1 h-4 w-4 shrink-0 text-[var(--color-primary-dark)]" strokeWidth={2.1} />
                  <div className="min-w-0">
                    <p className="section-kicker">Retrying weak areas</p>
                    <p className="mt-1 text-sm font-semibold leading-6 text-[var(--color-text-primary)]">{focus.join(" • ")}</p>
                    <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
                      Questions in this session will target these concepts.
                    </p>
                  </div>
                </div>
              ) : null}

              {curriculumError ? (
                <div className="flex items-center justify-between gap-3 rounded-[1.25rem] border border-[rgba(229,57,53,0.18)] bg-[var(--color-danger-light)] px-4 py-3 text-sm" role="alert">
                  <span className="flex items-center gap-2">
                    <TriangleAlert className="h-4 w-4 text-[var(--color-danger)]" strokeWidth={2.2} />
                    Could not load topics. {curriculumError}
                  </span>
                  <button type="button" className="secondary-btn" onClick={retryCurriculum}>
                    Retry
                  </button>
                </div>
              ) : null}

              {error ? (
                <div className="flex items-start gap-3 rounded-[1.25rem] border border-[rgba(229,57,53,0.18)] bg-[var(--color-danger-light)] px-4 py-3 text-sm" role="alert">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-danger)]" strokeWidth={2.2} />
                  <span className="leading-6 text-[var(--color-text-primary)]">{error}</span>
                </div>
              ) : null}

              <motion.div
                key={step}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
                className="min-h-[320px]"
              >
                {!curriculum && !curriculumError ? (
                  <p className="text-sm text-[var(--color-text-secondary)]">Loading topics...</p>
                ) : null}

                {curriculum && step === 0 ? (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {curriculum.topics.map((item) => (
                        <ChoiceCard
                          key={item.id}
                          title={item.label}
                          description={item.description}
                          selected={topicId === item.id}
                          onSelect={() => selectTopic(item.id)}
                        />
                      ))}
                    </div>
                  </div>
                ) : null}

                {curriculum && step === 1 && topic ? (
                  <div className="space-y-6">
                    <div>
                      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">Level</p>
                      <div className="grid gap-3 md:grid-cols-3">
                        {curriculum.levels.map((item) => (
                          <ChoiceCard
                            key={item.id}
                            title={item.label}
                            description={item.description}
                            selected={level === item.id}
                            onSelect={() => {
                              setLevel(item.id);
                              setError("");
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">
                          Subtopics <span className="font-normal normal-case tracking-normal">(optional, leave empty for a mix)</span>
                        </p>
                        {subtopicIds.length > 0 ? (
                          <button type="button" className="text-sm font-medium text-[var(--color-primary)]" onClick={() => setSubtopicIds([])}>
                            Clear ({subtopicIds.length})
                          </button>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {topic.subtopics.map((item) => {
                          const selected = subtopicIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleSubtopic(item.id)}
                              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${selected
                                  ? "border-[rgba(176,236,112,0.95)] bg-[rgba(176,236,112,0.3)] text-[var(--color-primary-dark)]"
                                  : "border-[rgba(65,105,67,0.16)] bg-white text-[var(--color-text-secondary)] hover:border-[rgba(65,105,67,0.3)]"
                                }`}
                            >
                              {selected ? <Check className="h-3.5 w-3.5" strokeWidth={2.4} /> : null}
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">Number of questions</p>
                      <div className="inline-flex w-full flex-wrap gap-2 rounded-[1.35rem] bg-[var(--color-surface-light)] p-2 sm:w-auto">
                        {QUESTION_COUNTS.map((item) => {
                          const selected = totalQuestions === item.value;
                          return (
                            <button
                              key={item.value}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setTotalQuestions(item.value)}
                              className={`min-w-[110px] flex-1 rounded-full px-5 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] sm:flex-none ${selected
                                  ? "bg-[var(--color-accent)] text-[var(--color-primary-dark)] shadow-[0_6px_16px_rgba(176,236,112,0.24)]"
                                  : "text-[var(--color-text-secondary)] hover:bg-[rgba(255,255,255,0.7)]"
                                }`}
                            >
                              <span className="block text-sm font-semibold">{item.value}</span>
                              <span className="block text-xs opacity-80">{item.hint}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}

                {curriculum && step === 2 ? (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {summary.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div key={item.label} className="rounded-[1.1rem] border border-[rgba(65,105,67,0.12)] bg-[var(--color-surface-light)] p-4">
                            <div className="flex items-start gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/70 text-[var(--color-primary-dark)]">
                                <Icon className="h-4 w-4" strokeWidth={2} />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">{item.label}</p>
                                <p className="mt-1 break-words text-sm font-semibold leading-5 text-[var(--color-text-primary)]">{item.value}</p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {lastScore ? (
                      <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
                        Your last {topic?.label} session scored {lastScore.score}/100 at {lastScore.level} level.
                      </p>
                    ) : null}
                    <p className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
                      <BadgeCheck className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={2.2} />
                      Preparing questions takes a few seconds.
                    </p>
                  </div>
                ) : null}
              </motion.div>

              <div className="flex flex-col-reverse gap-3 border-t border-[rgba(65,105,67,0.12)] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep((current) => Math.max(current - 1, 0));
                  }}
                  disabled={step === 0}
                  className="secondary-btn disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
                  Previous step
                </button>

                {step < totalSteps - 1 ? (
                  <button type="button" className="primary-btn" onClick={nextStep} disabled={!curriculum}>
                    Continue
                    <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => {
                      void startInterview();
                    }}
                      disabled={!canStart || submitting || loading || signingIn}
                    >
                      {signingIn ? (
                        "Signing in..."
                      ) : submitting ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                            Starting...
                          </>
                        ) : (
                          <>
                        {user ? "Start interview" : "Sign in and start"}
                        <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
