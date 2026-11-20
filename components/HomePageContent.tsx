"use client";

import { useSearchParams } from "next/navigation";
import { FullWidthSection } from "@/components/FullWidthSection";
import { HeroFullScreen } from "@/components/HeroFullScreen";
import { InterviewSetup } from "@/components/InterviewSetup";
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
  return (
    <>
      <HeroFullScreen />
      <FullWidthSection
        id="setup"
        className="scroll-mt-28 pb-[var(--space-3xl)] pt-3 sm:scroll-mt-32"
        contentClassName="full-app-shell space-y-6 pb-[var(--space-3xl)]"
        fullBleed
      >
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)] lg:items-end">
          <p className="section-kicker">Interactive Setup</p>
          <div className="space-y-3 lg:max-w-2xl">
            <h2 className="section-title">Start a focused interview round</h2>
            <p className="section-body">
              Pick a topic, a level, and optionally the subtopics you want to drill,
              then jump straight into the interview.
            </p>
          </div>
          <div className="soft-card hidden rounded-[1.5rem] p-5 lg:block">
            <p className="section-kicker">How scoring works</p>
            <p className="mt-3 text-sm leading-7 text-[var(--color-text-primary)]">
              Every question comes with the key points a strong answer must cover. After the interview you see which points you hit, which you missed, and a model answer to compare against.
            </p>
          </div>
        </div>
        <InterviewSetup retryParams={retryParams} />
      </FullWidthSection>
    </>
  );
}
