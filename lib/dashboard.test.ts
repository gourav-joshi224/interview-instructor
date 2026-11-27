import { describe, expect, it } from "vitest";
import { summarizeSessions } from "@/lib/dashboard";
import type { SessionSummary } from "@/lib/types";

const session = (id: string, topic: string, score: number | null, status: "completed" | "in_progress" = "completed"): SessionSummary => ({
  sessionId: id,
  mode: "standard",
  topic,
  topicId: topic.toLowerCase(),
  level: "beginner",
  totalQuestions: 5,
  status,
  overallScore: score,
  readiness: null,
  resumable: false,
  answeredCount: 0,
  createdAt: null,
});

describe("summarizeSessions", () => {
  it("handles an empty history without NaN or fake insights", () => {
    const stats = summarizeSessions([]);
    expect(stats.averageScore).toBeNull();
    expect(stats.trendDelta).toBeNull();
    expect(stats.trend).toEqual([]);
    expect(stats.byTopic).toEqual([]);
  });

  it("ignores unfinished sessions", () => {
    const stats = summarizeSessions([session("a", "DSA", null, "in_progress"), session("b", "DSA", 80)]);
    expect(stats.completed).toHaveLength(1);
    expect(stats.averageScore).toBe(80);
    expect(stats.trendDelta).toBeNull();
  });

  it("computes the trend from newest minus oldest, and orders the chart oldest first", () => {
    const stats = summarizeSessions([session("new", "DSA", 90), session("mid", "DSA", 60), session("old", "DSA", 40)]);
    expect(stats.trendDelta).toBe(50);
    expect(stats.trend.map((point) => point.score)).toEqual([40, 60, 90]);
  });

  it("averages per topic and lists the weakest topic first", () => {
    const stats = summarizeSessions([session("1", "DSA", 90), session("2", "Caching", 30), session("3", "DSA", 70), session("4", "Caching", 50)]);
    expect(stats.byTopic).toEqual([
      { topicId: "caching", topic: "Caching", sessions: 2, average: 40 },
      { topicId: "dsa", topic: "DSA", sessions: 2, average: 80 },
    ]);
  });
});
