import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DashboardClient } from "@/components/DashboardClient";
import type { SessionSummary } from "@/lib/types";

const base: SessionSummary = {
  sessionId: "s",
  mode: "standard",
  topic: "JavaScript",
  topicId: "javascript",
  level: "beginner",
  totalQuestions: 5,
  status: "completed",
  overallScore: 49,
  readiness: "developing",
  resumable: false,
  answeredCount: 5,
  createdAt: "2026-11-20T10:00:00.000Z",
};

describe("DashboardClient history", () => {
  it("lets the user continue an unfinished session and shows how far they got", () => {
    render(<DashboardClient sessions={[{ ...base, sessionId: "open", status: "in_progress", overallScore: null, resumable: true, answeredCount: 3 }]} />);
    expect(screen.getByRole("link", { name: /continue/i }).getAttribute("href")).toBe("/interview?session=open");
    expect(screen.getByText(/3 of 5 answered/)).toBeTruthy();
    expect(screen.getByText("Unfinished")).toBeTruthy();
  });

  it("lets the user reopen a finished report", () => {
    render(<DashboardClient sessions={[{ ...base, sessionId: "fin" }]} />);
    expect(screen.getByRole("link", { name: /view report/i }).getAttribute("href")).toBe("/interview?session=fin");
    expect(within(screen.getByRole("list")).getByText("49/100")).toBeTruthy();
  });

  it("offers no action for an old unfinished session that can no longer be continued", () => {
    render(<DashboardClient sessions={[{ ...base, sessionId: "legacy", status: "in_progress", overallScore: null, resumable: false }]} />);
    expect(screen.queryByRole("link", { name: /continue|view report/i })).toBeNull();
  });

  it("shows a real date, not a placeholder, when the server provides one", () => {
    render(<DashboardClient sessions={[base]} />);
    expect(screen.queryByText(/Date unavailable/)).toBeNull();
    expect(screen.getByText(/2026/)).toBeTruthy();
  });
});
