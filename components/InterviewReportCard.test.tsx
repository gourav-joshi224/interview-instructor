import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { InterviewReportCard } from "@/components/InterviewReportCard";
import type { FinishResponse } from "@/lib/types";

const make = (overrides: Partial<FinishResponse["report"]> = {}, level: FinishResponse["level"] = "intermediate"): FinishResponse => ({
  sessionId: "s1",
  mode: "standard",
  topic: "Caching",
  topicId: "caching",
  topicIds: ["caching"],
  level,
  totalQuestions: 2,
  status: "completed",
  answers: [
    { questionId: "q1", question: "How does cache-aside differ from write-through?", answer: "Cache-aside loads on a miss." },
    { questionId: "q2", question: "What is a cache stampede?", answer: "[skipped]" },
  ],
  questionResults: [
    {
      questionId: "q1",
      topicId: "caching",
      subtopicId: "cache-patterns",
      score: 75,
      concept: "Cache-aside",
      subtopic: "Caching patterns",
      attempt: "attempted",
      points: [
        { point: "App loads data into cache on a miss", verdict: "covered" },
        { point: "Write-through updates cache on every write", verdict: "missed" },
      ],
      strengths: [],
      misconceptions: ["Claims TTL guarantees freshness"],
      idealAnswer: "Cache-aside is lazy loading.",
      feedback: { explanationForUser: "Good on cache-aside, thin on write-through.", missingConcepts: [] },
      missedCheckpoints: [],
    },
    {
      questionId: "q2",
      topicId: "caching",
      subtopicId: "stampede-hot-keys",
      score: 0,
      concept: "Stampede",
      subtopic: "Stampede & hot keys",
      attempt: "skipped",
      points: [{ point: "Many requests rebuild the same key at once", verdict: "missed" }],
      strengths: [],
      misconceptions: [],
      idealAnswer: "",
      feedback: { explanationForUser: "You skipped this question.", missingConcepts: [] },
      missedCheckpoints: [],
    },
  ],
  report: {
    overallScore: 38,
    readiness: "not_ready",
    strengths: ["Clear on cache-aside"],
    weakAreas: ["Write-through", "Stampede"],
    communicationFeedback: "Concise.",
    technicalFeedback: "Gaps on write paths.",
    improvementPlan: "Read about write-through.",
    skillBreakdown: [{ skill: "Stampede & hot keys", score: 0 }, { skill: "Caching patterns", score: 7.5 }],
    learningResources: [{ title: "Redis docs", url: "https://redis.io/docs/latest/" }],
    ...overrides,
  },
});

describe("InterviewReportCard", () => {
  it("shows the score, readiness, skills, resources and per-point results", () => {
    render(<InterviewReportCard report={make()} />);

    expect(screen.getByText("38")).toBeTruthy();
    expect(screen.getByText("Not ready yet")).toBeTruthy();
    expect(screen.getByText("Stampede & hot keys")).toBeTruthy();
    expect(screen.getByText("Write-through updates cache on every write")).toBeTruthy();
    expect(screen.getAllByLabelText("Missed")).toHaveLength(2);
    expect(screen.getAllByLabelText("Covered")).toHaveLength(1);
    expect(screen.getByText("Claims TTL guarantees freshness")).toBeTruthy();
    expect(screen.getByText("Cache-aside is lazy loading.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Redis docs/ }).getAttribute("href")).toBe("https://redis.io/docs/latest/");
  });

  it("does not echo the skip marker back as the user's answer", () => {
    render(<InterviewReportCard report={make()} />);
    expect(screen.queryByText("[skipped]")).toBeNull();
    expect(screen.getByText("Cache-aside loads on a miss.")).toBeTruthy();
  });

  it("retries the weak areas at the same level, leaving out concepts that scored well", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(<InterviewReportCard report={make()} onRetryWeakAreas={onRetry} />);

    await user.click(screen.getByRole("button", { name: /retry weak areas/i }));
    expect(onRetry).toHaveBeenCalledWith({ topic: "caching", level: "intermediate", totalQuestions: 2, focus: ["Write-through", "Stampede"] });
  });

  it("offers the next level up only after a strong result, and never above advanced", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { rerender } = render(<InterviewReportCard report={make({ overallScore: 85, readiness: "strong" })} onRetryWeakAreas={onRetry} />);

    await user.click(screen.getByRole("button", { name: /try advanced/i }));
    expect(onRetry).toHaveBeenCalledWith(expect.objectContaining({ level: "advanced", focus: [] }));

    rerender(<InterviewReportCard report={make({ overallScore: 85, readiness: "strong" }, "advanced")} onRetryWeakAreas={onRetry} />);
    expect(screen.queryByRole("button", { name: /^try /i })).toBeNull();

    rerender(<InterviewReportCard report={make({ overallScore: 55 })} onRetryWeakAreas={onRetry} />);
    expect(screen.queryByRole("button", { name: /^try /i })).toBeNull();
  });

  it("copes with empty strengths and no resources", () => {
    render(<InterviewReportCard report={make({ strengths: [], weakAreas: [], learningResources: [] })} />);
    expect(screen.getByText(/no clear strengths yet/i)).toBeTruthy();
    expect(screen.queryByText("Study material")).toBeNull();
  });

  it("retries the weakest topic of a resume interview, not the whole mix", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const base = make({ overallScore: 50, weakAreas: ["Something session wide"] });
    const resume: FinishResponse = {
      ...base,
      mode: "resume",
      topic: "Resume interview",
      topicId: "resume",
      topicIds: ["nodejs", "databases"],
      questionResults: [
        { ...base.questionResults[0], topicId: "nodejs", score: 90, concept: "Streams" },
        { ...base.questionResults[1], topicId: "databases", score: 20, concept: "Composite indexes" },
      ],
    };
    render(<InterviewReportCard report={resume} onRetryWeakAreas={onRetry} />);

    await user.click(screen.getByRole("button", { name: /retry weak areas/i }));
    expect(onRetry).toHaveBeenCalledWith({ topic: "databases", level: "intermediate", totalQuestions: 2, focus: ["Composite indexes"] });
    expect(screen.getByText(/Resume interview/)).toBeTruthy();
  });

  it("never offers a next level for a resume interview", () => {
    const base = make({ overallScore: 95, readiness: "strong" });
    render(<InterviewReportCard report={{ ...base, mode: "resume", topicId: "resume" }} onRetryWeakAreas={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /^try /i })).toBeNull();
  });

  it("says which weak area each study link is for", () => {
    const base = make({ learningResources: [{ title: "Node.js: backpressuring in streams", url: "https://nodejs.org/en/learn/modules/backpressuring-in-streams", reason: "Streams & buffers" }] });
    render(<InterviewReportCard report={base} />);
    expect(screen.getByText("For: Streams & buffers")).toBeTruthy();
    expect(screen.getByRole("link", { name: /backpressuring in streams/i }).getAttribute("href")).toContain("nodejs.org");
  });

  it("formats code and terms in feedback and in the full question instead of showing raw markers", async () => {
    const user = userEvent.setup();
    const base = make();
    base.answers[0].question = "A **counter** declares `let count = 0`. What happens to `count`?";
    base.questionResults[0].feedback.explanationForUser = "You missed that `count` lives in the **closure**.";
    const { container } = render(<InterviewReportCard report={base} />);
    await user.click(container.querySelector("summary") as HTMLElement);

    expect(container.querySelectorAll("code.rt-code").length).toBeGreaterThanOrEqual(3);
    expect(container.querySelectorAll("strong.rt-term").length).toBeGreaterThanOrEqual(2);
    expect(container.textContent).not.toMatch(/`|\*\*/);
  });
});
