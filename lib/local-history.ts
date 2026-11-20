import type { Level } from "@/lib/types";

export type ScoreEntry = {
  date: string;
  score: number;
  level: Level;
};

export type RetryParams = {
  topic: string;
  level: Level;
  totalQuestions: number;
  focus: string[];
};

const scoresKey = (topicId: string) => `ig_scores_${topicId.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;

export function saveSessionScore(topicId: string, entry: ScoreEntry): void {
  try {
    const next = [...getSessionScores(topicId), entry].slice(-10);
    localStorage.setItem(scoresKey(topicId), JSON.stringify(next));
  } catch {
    // Score history is a convenience. Ignore storage failures.
  }
}

export function getSessionScores(topicId: string): ScoreEntry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(scoresKey(topicId)) ?? "[]");
    return Array.isArray(parsed) ? (parsed as ScoreEntry[]) : [];
  } catch {
    return [];
  }
}
