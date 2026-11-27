import type { Level, SessionSummary } from "@/lib/types";

export type TopicAverage = { topicId: string; topic: string; sessions: number; average: number };

export type DashboardStats = {
  completed: SessionSummary[];
  averageScore: number | null;
  /** Latest minus earliest score across the visible completed sessions, or null with fewer than two. */
  trendDelta: number | null;
  trend: Array<{ id: string; label: string; score: number }>;
  byTopic: TopicAverage[];
};

export const LEVEL_LABEL: Record<Level, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export function summarizeSessions(sessions: SessionSummary[]): DashboardStats {
  // The API returns newest first.
  const completed = sessions.filter((session) => session.status === "completed" && session.overallScore !== null);

  const averageScore =
    completed.length > 0
      ? Math.round(completed.reduce((sum, session) => sum + (session.overallScore ?? 0), 0) / completed.length)
      : null;

  const trendDelta =
    completed.length >= 2
      ? (completed[0].overallScore ?? 0) - (completed[completed.length - 1].overallScore ?? 0)
      : null;

  const trend = [...completed]
    .slice(0, 10)
    .reverse()
    .map((session, index) => ({ id: session.sessionId, label: `#${index + 1}`, score: session.overallScore ?? 0 }));

  const groups = new Map<string, { topic: string; scores: number[] }>();
  for (const session of completed) {
    const key = session.topicId || session.topic;
    const group = groups.get(key) ?? { topic: session.topic, scores: [] };
    group.scores.push(session.overallScore ?? 0);
    groups.set(key, group);
  }
  const byTopic = [...groups.entries()]
    .map(([topicId, group]) => ({
      topicId,
      topic: group.topic,
      sessions: group.scores.length,
      average: Math.round(group.scores.reduce((sum, score) => sum + score, 0) / group.scores.length),
    }))
    .sort((left, right) => left.average - right.average);

  return { completed, averageScore, trendDelta, trend, byTopic };
}
