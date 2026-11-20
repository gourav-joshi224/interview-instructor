"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FullWidthSection } from "@/components/FullWidthSection";
import { InterviewReportCard } from "@/components/InterviewReportCard";
import { readLatestReport } from "@/lib/active-session";
import type { RetryParams } from "@/lib/local-history";
import type { FinishResponse } from "@/lib/types";

export default function ResultPage() {
  const router = useRouter();
  const [report, setReport] = useState<FinishResponse | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setReport(readLatestReport<FinishResponse>());
    setChecked(true);
  }, []);

  const handleRetry = (params: RetryParams) => {
    const next = new URLSearchParams({
      retryTopic: params.topic,
      retryLevel: params.level,
      retryTotalQuestions: String(params.totalQuestions),
    });
    for (const item of params.focus) next.append("retryFocus", item);
    router.push(`/?${next.toString()}#setup`);
  };

  return (
    <FullWidthSection className="page-shell" contentClassName="full-app-shell py-4 sm:py-5" fullBleed>
      {report ? (
        <InterviewReportCard report={report} onRetryWeakAreas={handleRetry} />
      ) : checked ? (
        <div className="surface-card mx-auto max-w-2xl space-y-4 p-8 text-center">
          <p className="section-kicker">No report found</p>
          <h1 className="text-type-h2 text-[var(--color-text-primary)]">Finish an interview to see your report.</h1>
          <p className="text-sm leading-7 text-[var(--color-text-secondary)]">
            Reports from earlier sessions are not stored in this browser tab.
          </p>
          <Link href="/" className="primary-btn">
            Back to setup
          </Link>
        </div>
      ) : null}
    </FullWidthSection>
  );
}
