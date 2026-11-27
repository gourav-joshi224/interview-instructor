"use client";

import { ArrowRight, Check, FileUp, ShieldCheck, TriangleAlert, UploadCloud } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent } from "react";
import { clearActiveSession } from "@/lib/active-session";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { encodeSkill } from "@/lib/resume-skills";
import type { Level, ResumeProfile, ResumeSkill, SkillStrength } from "@/lib/types";

const MAX_BYTES = 2 * 1024 * 1024;
const LEVELS: Array<{ id: Level; label: string; hint: string }> = [
  { id: "beginner", label: "Beginner", hint: "Fundamentals" },
  { id: "intermediate", label: "Intermediate", hint: "Apply and debug" },
  { id: "advanced", label: "Advanced", hint: "Trade-offs and scale" },
];
const COUNTS = [3, 5, 10];
const STRENGTH_LABEL: Record<SkillStrength, string> = { core: "Core", used: "Used", mentioned: "Mentioned" };

type Phase = "pick" | "analyzing" | "review";

export function ResumeSetup() {
  const router = useRouter();
  const { user, loading, getIdToken, signIn } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);

  const [phase, setPhase] = useState<Phase>("pick");
  const [fileName, setFileName] = useState("");
  const [profile, setProfile] = useState<ResumeProfile | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [level, setLevel] = useState<Level>("intermediate");
  const [total, setTotal] = useState(5);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [dragging, setDragging] = useState(false);

  const analyze = async (file: File) => {
    setError("");
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Upload your resume as a PDF.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That PDF is larger than 2 MB. Export a smaller version and try again.");
      return;
    }

    if (!user) {
      try {
        await signIn();
      } catch {
        setError("Sign in with Google to analyse your resume.");
        return;
      }
    }

    setFileName(file.name);
    setPhase("analyzing");
    try {
      const form = new FormData();
      form.append("file", file);
      const result = await apiFetch<ResumeProfile>("/resume/analyze", { formData: form, getIdToken });
      setProfile(result);
      setLevel(result.suggestedLevel);
      // Skills only listed in a skills section start unticked: they are the weakest evidence.
      setSelected(new Set(result.skills.filter((skill) => skill.strength !== "mentioned").map((skill) => skill.topicId)));
      setPhase("review");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not read that resume.");
      setPhase("pick");
    }
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    const files = event.dataTransfer.files;
    if (files.length > 1) {
      setError("Drop one PDF at a time.");
      return;
    }
    const file = files[0];
    if (file) void analyze(file);
  };

  const reset = () => {
    setPhase("pick");
    setProfile(null);
    setSelected(new Set());
    setFileName("");
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const toggle = (topicId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(topicId)) next.delete(topicId);
      else next.add(topicId);
      return next;
    });

  const start = () => {
    if (!profile || selected.size === 0) return;
    setStarting(true);
    clearActiveSession();
    const params = new URLSearchParams({ mode: "resume", level, totalQuestions: String(total) });
    for (const skill of profile.skills) {
      if (selected.has(skill.topicId)) params.append("skill", encodeSkill(skill));
    }
    router.push(`/interview?${params.toString()}`);
  };

  const chosen = profile?.skills.filter((skill) => selected.has(skill.topicId)) ?? [];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 rounded-[1.6rem] border border-[rgba(65,105,67,0.12)] bg-[linear-gradient(180deg,rgba(255,255,255,0.94)_0%,rgba(248,250,246,0.98)_100%)] p-4 shadow-[0_14px_36px_rgba(20,69,22,0.06)] sm:p-5 lg:p-6">
      <div className="space-y-1">
        <h3 className="text-type-h2 tracking-[-0.015em] text-[var(--color-text-primary)]">
          {phase === "review" ? "Check what we found" : "Interview me on my resume"}
        </h3>
        <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
          {phase === "review"
            ? "Untick anything you do not want to be asked about. Questions test the topic itself, so you are never graded on claims we cannot verify."
            : "We read your PDF once to find the topics you have worked on, then build an interview around them."}
        </p>
      </div>

      <p className="flex items-start gap-2 rounded-[1rem] bg-[rgba(176,236,112,0.14)] px-4 py-3 text-sm leading-6 text-[var(--color-text-primary)]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" strokeWidth={2.2} />
        Your PDF is processed in memory and never saved. Only the skills you confirm are used to build questions. Contact details are not kept.
      </p>

      {error ? (
        <div className="flex items-start gap-3 rounded-[1.25rem] border border-[rgba(229,57,53,0.18)] bg-[var(--color-danger-light)] px-4 py-3 text-sm" role="alert">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-danger)]" strokeWidth={2.2} />
          <span className="leading-6 text-[var(--color-text-primary)]">{error}</span>
        </div>
      ) : null}

      <input
        ref={inputRef}
        id="resume-file"
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        disabled={phase === "analyzing"}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void analyze(file);
        }}
      />

      {phase === "pick" ? (
        <label
          htmlFor="resume-file"
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            setDragging(true);
          }}
          onDragLeave={(event) => {
            // Leaving to a child element is not leaving the zone.
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
          }}
          onDrop={onDrop}
          data-dragging={dragging}
          className={`flex cursor-pointer flex-col items-center gap-3 rounded-[1.35rem] border-2 border-dashed px-6 py-10 text-center transition focus-within:ring-2 focus-within:ring-[var(--color-accent)] ${
            dragging
              ? "border-[var(--color-primary)] bg-[rgba(176,236,112,0.3)] shadow-[0_0_0_4px_rgba(176,236,112,0.25)]"
              : "border-[rgba(65,105,67,0.3)] bg-[rgba(215,226,214,0.42)] hover:bg-[rgba(215,226,214,0.7)]"
          }`}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[rgba(176,236,112,0.3)] text-[var(--color-primary-dark)]">
            <UploadCloud className="h-5 w-5" strokeWidth={2.2} />
          </span>
          <span className="text-sm font-semibold text-[var(--color-text-primary)]">{dragging ? "Drop your PDF here" : "Drag and drop your PDF here, or click to choose"}</span>
          <span className="text-sm text-[var(--color-text-secondary)]">PDF only, up to 2 MB</span>
        </label>
      ) : null}

      {phase === "analyzing" ? (
        <div className="flex flex-col items-center gap-3 rounded-[1.35rem] bg-[var(--color-surface-light)] px-6 py-10 text-center" role="status" aria-live="polite">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--color-primary)] border-t-transparent" aria-hidden="true" />
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">Reading {fileName}...</p>
          <p className="text-sm text-[var(--color-text-secondary)]">This usually takes 10 to 40 seconds.</p>
        </div>
      ) : null}

      {phase === "review" && profile ? (
        <div className="space-y-6">
          <div className="rounded-[1.1rem] border border-[rgba(65,105,67,0.12)] bg-[var(--color-surface-light)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <FileUp className="h-4 w-4 shrink-0 text-[var(--color-primary-dark)]" strokeWidth={2} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--color-text-primary)]">{profile.roleSummary || "Resume analysed"}</p>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    {profile.yearsExperience !== null ? `About ${profile.yearsExperience} years of experience · ` : ""}
                    {fileName}
                  </p>
                </div>
              </div>
              <button type="button" className="text-sm font-medium text-[var(--color-primary)]" onClick={reset}>
                Use a different file
              </button>
            </div>
          </div>

          {profile.skills.length === 0 ? (
            <p className="rounded-[1rem] bg-[var(--color-danger-light)] px-4 py-3 text-sm leading-6 text-[var(--color-text-primary)]">
              We could not match this resume to any topic we can interview on yet. Try the standard setup and pick a topic instead.
            </p>
          ) : (
            <fieldset className="space-y-3">
              <legend className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">
                Topics to be asked about ({chosen.length} selected)
              </legend>
              {profile.skills.map((skill: ResumeSkill) => {
                const on = selected.has(skill.topicId);
                return (
                  <label
                    key={skill.topicId}
                    className={`flex cursor-pointer items-start gap-3 rounded-[1.2rem] border p-4 transition focus-within:ring-2 focus-within:ring-[var(--color-accent)] ${
                      on ? "border-[rgba(176,236,112,0.95)] bg-white shadow-[0_8px_20px_rgba(20,69,22,0.08)]" : "border-[rgba(65,105,67,0.14)] bg-[rgba(255,255,255,0.7)]"
                    }`}
                  >
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(skill.topicId)} />
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                        on ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white" : "border-[rgba(65,105,67,0.3)] bg-white"
                      }`}
                    >
                      {on ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-semibold text-[var(--color-text-primary)]">{skill.topic}</span>
                        <span className="rounded-full bg-[rgba(20,69,22,0.08)] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-primary-dark)]">
                          {STRENGTH_LABEL[skill.strength]}
                        </span>
                      </span>
                      {skill.evidence ? <span className="mt-1 block text-sm leading-6 text-[var(--color-text-secondary)]">{skill.evidence}</span> : null}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          )}

          {profile.unmapped.length > 0 ? (
            <p className="text-sm leading-6 text-[var(--color-text-secondary)]">
              Also on your resume, not covered yet: <span className="font-medium text-[var(--color-text-primary)]">{profile.unmapped.join(", ")}</span>.
            </p>
          ) : null}

          {profile.skills.length > 0 ? (
            <>
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">Level</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {LEVELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={level === item.id}
                      onClick={() => setLevel(item.id)}
                      className={`rounded-[1.2rem] border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                        level === item.id ? "border-[rgba(176,236,112,0.95)] bg-white shadow-[0_8px_20px_rgba(20,69,22,0.08)]" : "border-[rgba(65,105,67,0.16)] bg-[rgba(255,255,255,0.72)]"
                      }`}
                    >
                      <span className="block text-[15px] font-semibold text-[var(--color-text-primary)]">
                        {item.label}
                        {item.id === profile.suggestedLevel ? <span className="ml-2 text-xs font-medium text-[var(--color-primary)]">suggested</span> : null}
                      </span>
                      <span className="mt-1 block text-sm text-[var(--color-text-secondary)]">{item.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">Number of questions</p>
                <div className="inline-flex flex-wrap gap-2 rounded-[1.35rem] bg-[var(--color-surface-light)] p-2">
                  {COUNTS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={total === count}
                      onClick={() => setTotal(count)}
                      className={`min-w-[72px] rounded-full px-5 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                        total === count ? "bg-[var(--color-accent)] text-[var(--color-primary-dark)]" : "text-[var(--color-text-secondary)] hover:bg-white/70"
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
                {chosen.length > total ? (
                  <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                    You picked {chosen.length} topics but {total} questions, so the strongest {total} will be used.
                  </p>
                ) : null}
              </div>

              <div className="flex justify-end border-t border-[rgba(65,105,67,0.12)] pt-5">
                <button type="button" className="primary-btn disabled:cursor-not-allowed disabled:opacity-40" disabled={chosen.length === 0 || starting || loading} onClick={start}>
                  {starting ? "Starting..." : "Start resume interview"}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                </button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
