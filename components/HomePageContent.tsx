"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ContinueBanner } from "@/components/ContinueBanner";
import { FullWidthSection } from "@/components/FullWidthSection";
import { HeroFullScreen } from "@/components/HeroFullScreen";
import { InterviewSetup } from "@/components/InterviewSetup";
import { ResumeSetup } from "@/components/ResumeSetup";
import type { RetryParams } from "@/lib/local-history";
import type { Level } from "@/lib/types";

const isLevel = (value: string | null): value is Level =>
  value === "beginner" || value === "intermediate" || value === "advanced";

export function HomePageContent() {
  const searchParams = useSearchParams();
  const retryTopic = searchParams.get("retryTopic");
  const retryLevel = searchParams.get("retryLevel");
  const retryTotal = Number.parseInt(searchParams.get("retryTotalQuestions") ?? "", 10);

  const retryParams: RetryParams | null =
    retryTopic && isLevel(retryLevel) && Number.isInteger(retryTotal) && retryTotal > 0
      ? {
          topic: retryTopic,
          level: retryLevel,
          totalQuestions: Math.min(retryTotal, 10),
          focus: searchParams.getAll("retryFocus").map((item) => item.trim()).filter(Boolean).slice(0, 5),
        }
      : null;

  return <HomePageLayout retryParams={retryParams} />;
}

export function HomePageFallback() {
  return <HomePageLayout retryParams={null} />;
}

type HomePageLayoutProps = {
  retryParams: RetryParams | null;
};

function HomePageLayout({ retryParams }: HomePageLayoutProps) {
  const [mode, setMode] = useState<"standard" | "resume">("standard");
  return (
    <>
      <HeroFullScreen />
      <FullWidthSection
        id="setup"
        className="scroll-mt-28 pb-[var(--space-3xl)] pt-3 sm:scroll-mt-32"
        contentClassName="full-app-shell space-y-6 pb-[var(--space-3xl)]"
        fullBleed
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)] lg:items-start">
          <div className="space-y-4">
            <p className="section-kicker">Interactive Setup</p>
            <div className="soft-card rounded-[1.5rem] p-5 lg:max-w-xl">
              <p className="section-kicker">How scoring works</p>
              <p className="mt-3 text-sm leading-7 text-[var(--color-text-primary)]">
                Every question comes with the key points a strong answer must cover. After the interview you see which points you hit, which you missed, and a model answer to compare against.
              </p>
            </div>
          </div>
          <div className="space-y-3 lg:max-w-2xl">
            <h2 className="section-title">Start a focused interview round</h2>
            <p className="section-body">
              Pick a topic, a level, and optionally the subtopics you want to drill, then jump straight into the interview.
            </p>
          </div>
        </div>
        <ContinueBanner />
        <div className="mx-auto flex w-full max-w-5xl justify-center">
          <div role="tablist" aria-label="Interview type" className="inline-flex rounded-full bg-[var(--color-surface-light)] p-1.5">
            {(
              [
                ["standard", "Pick a topic"],
                ["resume", "Use my resume"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                onClick={() => setMode(id)}
                className={`rounded-full px-5 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${
                  mode === id ? "bg-white text-[var(--color-primary-dark)] shadow-[0_4px_12px_rgba(20,69,22,0.1)]" : "text-[var(--color-text-secondary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {mode === "standard" || retryParams ? <InterviewSetup retryParams={retryParams} /> : <ResumeSetup />}
      </FullWidthSection>
    </>
  );
}
