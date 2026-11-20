"use client";

import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Home, PenLine, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoadingScreen } from "@/components/LoadingScreen";
import { ApiError, apiFetch } from "@/lib/api";
import {
  clearActiveSession,
  readActiveSession,
  readDraft,
  saveLatestReport,
  writeActiveSession,
  writeDraft,
} from "@/lib/active-session";
import { useAuth } from "@/lib/auth-context";
import { saveSessionScore } from "@/lib/local-history";
import { decodeSkills, encodeSkill } from "@/lib/resume-skills";
import type {
  FinishResponse,
  Level,
  ProgressResponse,
  SessionState,
  StartSessionResponse,
} from "@/lib/types";

const START_MESSAGES = ["Choosing subtopics...", "Writing your questions...", "Checking difficulty and relevance..."];
const FINISH_MESSAGES = ["Reading your answers...", "Checking each key point...", "Writing feedback and a study plan..."];
const LEVEL_LABEL: Record<Level, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };
const SKIP_TEXT = "[skipped]";

type Current = {
  sessionId: string;
  question: string;
  questionId: string;
  questionNumber: number;
  totalQuestions: number;
};

type Phase = "starting" | "answering" | "saving" | "finishing" | "ready-to-finish" | "error";

/** Renders question text, turning fenced code blocks into readable code. */
function QuestionText({ text }: { text: string }) {
  const parts = text.split(/```(?:[a-zA-Z0-9+#-]*)\n?([\s\S]*?)```/g);
  return (
    <div className="space-y-3">
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <pre
            key={index}
            className="overflow-x-auto rounded-xl bg-[var(--color-primary-dark)] p-4 text-sm leading-6 text-white"
          >
            <code>{part.replace(/\n$/, "")}</code>
          </pre>
        ) : part.trim() ? (
          <p key={index} className="whitespace-pre-wrap text-lg font-semibold leading-8 text-[var(--color-text-primary)]">
            {part.trim()}
          </p>
        ) : (
          <Fragment key={index} />
        ),
      )}
    </div>
  );
}

export function InterviewBox() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, getIdToken, signIn } = useAuth();

  const mode: "standard" | "resume" = searchParams.get("mode") === "resume" ? "resume" : "standard";
  const topic = searchParams.get("topic") ?? "";
  const skillParams = searchParams.getAll("skill");
  const skills = useMemo(() => (mode === "resume" ? decodeSkills(skillParams) : []), [mode, skillParams.join("\n")]); // eslint-disable-line react-hooks/exhaustive-deps
  const levelParam = searchParams.get("level") ?? "";
  const level: Level | null =
    levelParam === "beginner" || levelParam === "intermediate" || levelParam === "advanced" ? levelParam : null;
  const subtopics = useMemo(
    () => (searchParams.get("subtopics") ?? "").split(",").map((item) => item.trim()).filter(Boolean),
    [searchParams],
  );
  const focus = useMemo(() => searchParams.getAll("focus").filter(Boolean), [searchParams]);
  const requestedTotal = Math.min(10, Math.max(1, Number.parseInt(searchParams.get("totalQuestions") ?? "5", 10) || 5));
  const signature = `${mode}|${topic}|${level}|${subtopics.join(",")}|${focus.join(",")}|${requestedTotal}|${skills.map(encodeSkill).join(";")}`;
  const missingSetup = !level || (mode === "resume" ? skills.length === 0 : !topic);

  const [phase, setPhase] = useState<Phase>("starting");
  const [current, setCurrent] = useState<Current | null>(null);
  const [topicLabel, setTopicLabel] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  // Guards against React strict mode running the effect twice, which would start two sessions.
  const startedFor = useRef<string | null>(null);

  const wordCount = useMemo(() => (answer.trim() ? answer.trim().split(/\s+/).length : 0), [answer]);

  const begin = useCallback(
    (state: { sessionId: string; questionNumber: number; totalQuestions: number; question: string; questionId: string; topic: string }) => {
      setTopicLabel(state.topic);
      setCurrent({
        sessionId: state.sessionId,
        question: state.question,
        questionId: state.questionId,
        questionNumber: state.questionNumber,
        totalQuestions: state.totalQuestions,
      });
      setAnswer(readDraft(state.sessionId, state.questionId));
      setPhase("answering");
    },
    [],
  );

  const finish = useCallback(
    async (sessionId: string) => {
      setPhase("finishing");
      setError("");
      try {
        const report = await apiFetch<FinishResponse>("/session/finish", {
          body: { sessionId },
          getIdToken,
        });
        saveLatestReport(report);
        saveSessionScore(report.topicId || topic || "resume", {
          date: new Date().toISOString().slice(0, 10),
          score: report.report.overallScore,
          level: report.level,
        });
        clearActiveSession();
        router.push("/result");
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Could not finish the interview.");
        // Every answer is already saved, so the user can simply retry grading.
        setPhase("ready-to-finish");
      }
    },
    [getIdToken, router, topic],
  );

  // Start a new session, or resume the one this tab already has for the same setup.
  useEffect(() => {
    if (authLoading || !user || missingSetup || !level) return;
    const runKey = `${signature}#${attempt}`;
    if (startedFor.current === runKey) return;
    startedFor.current = runKey;

    const run = async () => {
      setPhase("starting");
      setError("");
      try {
        const existingId = readActiveSession(signature);
        if (existingId) {
          try {
            const state = await apiFetch<SessionState>(`/session/${existingId}`, { getIdToken });
            if (state.status === "in_progress") {
              if (state.done || !state.question || !state.questionId) {
                // Every answer was saved but grading never finished.
                setTopicLabel(state.topic);
                setCurrent({ sessionId: state.sessionId, question: "", questionId: "", questionNumber: state.totalQuestions, totalQuestions: state.totalQuestions });
                await finish(state.sessionId);
                return;
              }
              begin({ ...state, question: state.question, questionId: state.questionId });
              return;
            }
          } catch (resumeError) {
            if (resumeError instanceof ApiError && resumeError.isAuthError) throw resumeError;
            // Missing or unusable session: fall through and start a fresh one.
          }
          clearActiveSession();
        }

        const started = await apiFetch<StartSessionResponse>("/session/start", {
          body:
            mode === "resume"
              ? { mode: "resume", level, totalQuestions: requestedTotal, skills }
              : {
                  topic,
                  level,
                  totalQuestions: requestedTotal,
                  ...(subtopics.length > 0 ? { subtopics } : {}),
                  ...(focus.length > 0 ? { focus } : {}),
                },
          getIdToken,
        });
        writeActiveSession(started.sessionId, signature);
        begin({ ...started, question: started.question ?? "", questionId: started.questionId ?? "" });
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Could not start the interview.");
        setPhase("error");
      }
    };
    void run();
  }, [authLoading, user, missingSetup, level, signature, attempt, mode, topic, skills, requestedTotal, subtopics, focus, getIdToken, begin, finish]);

  const submit = useCallback(
    async (text: string) => {
      if (!current || phase !== "answering") return;
      const body = text.trim();
      if (!body) {
        setError("Write an answer first, or choose “I don’t know”.");
        return;
      }
      setPhase("saving");
      setError("");
      try {
        const next = await apiFetch<ProgressResponse>("/session/progress", {
          body: { sessionId: current.sessionId, questionId: current.questionId, answer: body },
          getIdToken,
        });
        writeDraft(current.sessionId, current.questionId, "");
        if (next.done || !next.question || !next.questionId) {
          await finish(current.sessionId);
          return;
        }
        setCurrent({
          sessionId: current.sessionId,
          question: next.question,
          questionId: next.questionId,
          questionNumber: next.questionNumber,
          totalQuestions: next.totalQuestions,
        });
        setAnswer(readDraft(current.sessionId, next.questionId));
        setPhase("answering");
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Could not save your answer.");
        setPhase("answering");
      }
    },
    [current, phase, getIdToken, finish],
  );

  const onAnswerChange = (value: string) => {
    setAnswer(value);
    if (current) writeDraft(current.sessionId, current.questionId, value);
  };

  if (missingSetup) {
    return (
      <div className="editor-panel mx-auto max-w-3xl space-y-4 p-8 text-center">
        <p className="section-kicker">Missing setup</p>
        <h1 className="text-type-h2 text-[var(--color-text-primary)]">Start from the setup screen first.</h1>
        <p className="text-sm leading-7 text-[var(--color-text-secondary)]">{mode === "resume" ? "A level and at least one skill from your resume are required." : "A topic and a level are required to start an interview."}</p>
        <Link href="/" className="primary-btn">Back to setup</Link>
      </div>
    );
  }

  if (!authLoading && !user) {
    return (
      <div className="editor-panel mx-auto max-w-3xl space-y-4 p-8 text-center">
        <p className="section-kicker">Sign in required</p>
        <h1 className="text-type-h2 text-[var(--color-text-primary)]">Sign in to continue your interview.</h1>
        <button type="button" className="primary-btn" onClick={() => void signIn()}>
          Sign in with Google
        </button>
      </div>
    );
  }

  if (authLoading || phase === "starting") {
    return <LoadingScreen title="Preparing your interview" messages={START_MESSAGES} subtitle="Writing questions for your topic and level." />;
  }

  if (phase === "finishing") {
    return <LoadingScreen title="Reviewing your answers" messages={FINISH_MESSAGES} subtitle="This usually takes 10 to 30 seconds." />;
  }

  if (phase === "error" || (phase === "ready-to-finish" && current)) {
    return (
      <div className="editor-panel mx-auto max-w-3xl space-y-4 p-8 text-center" role="alert">
        <TriangleAlert className="mx-auto h-8 w-8 text-[var(--color-danger)]" strokeWidth={2} />
        <h1 className="text-type-h2 text-[var(--color-text-primary)]">
          {phase === "error" ? "Could not start the interview" : "Your answers are saved"}
        </h1>
        <p className="text-sm leading-7 text-[var(--color-text-secondary)]">{error}</p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {phase === "ready-to-finish" && current ? (
            <button type="button" className="primary-btn" onClick={() => void finish(current.sessionId)}>
              Try grading again
            </button>
          ) : (
            <button
              type="button"
              className="primary-btn"
              onClick={() => setAttempt((value) => value + 1)}
            >
              Try again
            </button>
          )}
          <Link href="/" className="secondary-btn">Back to setup</Link>
        </div>
      </div>
    );
  }

  if (!current) return null;

  const isLast = current.questionNumber >= current.totalQuestions;
  const saving = phase === "saving";
  const progressPercent = ((current.questionNumber - 1) / current.totalQuestions) * 100;

  return (
    <div className="flex w-full flex-col gap-5">
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="surface-card overflow-hidden rounded-[2rem]">
        <div className="bg-gradient-balance-card px-6 py-5 text-[var(--color-text-on-dark)] sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              <span>{topicLabel || topic}</span>
              <span className="text-white/50">/</span>
              <span>{LEVEL_LABEL[level as Level]}</span>
              {focus.length > 0 ? <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs">Weak-area retry</span> : null}
            </div>
            <div className="flex items-center gap-3">
              <p className="numeric-tabular text-sm font-semibold">
                Question {current.questionNumber} of {current.totalQuestions}
              </p>
              <Link href="/" aria-label="Leave the interview. Your progress is saved." className="inline-flex h-10 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold text-white transition hover:bg-white/25">
                <Home className="h-4 w-4" strokeWidth={1.8} />
                Exit
              </Link>
            </div>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuemin={0} aria-valuemax={current.totalQuestions} aria-valuenow={current.questionNumber - 1}>
            <div className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-300" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>
      </motion.section>

      <div className="grid gap-5 xl:grid-cols-[minmax(320px,0.4fr)_minmax(0,0.6fr)]">
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="editor-panel space-y-4 p-6 sm:p-7 xl:sticky xl:top-24 xl:self-start">
          <p className="section-kicker">Question {current.questionNumber}</p>
          <div className="rounded-[1.5rem] bg-[linear-gradient(180deg,rgba(20,69,22,0.06)_0%,rgba(176,236,112,0.1)_100%)] p-5">
            <QuestionText text={current.question} />
          </div>
          <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
            Explain your reasoning in your own words. Mention trade-offs and edge cases where they apply.
          </p>
        </motion.section>

        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="editor-panel space-y-4 p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-primary-dark)]">
              <PenLine className="h-4 w-4" strokeWidth={2} />
              Your answer
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-text-secondary)]">
              {wordCount} words · draft saved
            </p>
          </div>

          <textarea
            value={answer}
            onChange={(event) => onAnswerChange(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                void submit(answer);
              }
            }}
            disabled={saving}
            aria-label="Your answer"
            placeholder="Write your answer here. Press Ctrl+Enter (or Cmd+Enter) to submit."
            className="interactive-field min-h-[360px] resize-y px-4 py-3 text-base leading-7"
          />

          {error ? (
            <p className="text-sm font-medium text-[var(--color-danger)]" role="alert">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col gap-3 border-t border-[rgba(65,105,67,0.12)] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={saving}
              onClick={() => void submit(SKIP_TEXT)}
              className="text-sm font-medium text-[var(--color-primary)] transition hover:text-[var(--color-primary-dark)] disabled:opacity-40"
            >
              I don’t know this one
            </button>
            <button
              type="button"
              onClick={() => void submit(answer)}
              disabled={saving || !answer.trim()}
              className="primary-btn disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                  Saving...
                </>
              ) : isLast ? (
                <>
                  Finish interview
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.8} />
                </>
              ) : (
                <>
                  Next question
                  <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                </>
              )}
            </button>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
