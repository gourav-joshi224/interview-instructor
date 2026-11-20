/** Remembers the in-progress session for this tab so a refresh resumes instead of starting over. */

const ACTIVE_KEY = "ig_active_session";
const REPORT_KEY = "latest-interview-report";

type Active = { sessionId: string; signature: string };

export function readActiveSession(signature: string): string | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(ACTIVE_KEY) ?? "null") as Active | null;
    return parsed && parsed.signature === signature ? parsed.sessionId : null;
  } catch {
    return null;
  }
}

export function writeActiveSession(sessionId: string, signature: string): void {
  try {
    sessionStorage.setItem(ACTIVE_KEY, JSON.stringify({ sessionId, signature } satisfies Active));
  } catch {
    // Resume is best effort.
  }
}

export function clearActiveSession(): void {
  try {
    sessionStorage.removeItem(ACTIVE_KEY);
  } catch {
    // ignore
  }
}

const draftKey = (sessionId: string, questionId: string) => `ig_draft_${sessionId}_${questionId}`;

export function readDraft(sessionId: string, questionId: string): string {
  try {
    return sessionStorage.getItem(draftKey(sessionId, questionId)) ?? "";
  } catch {
    return "";
  }
}

export function writeDraft(sessionId: string, questionId: string, text: string): void {
  try {
    if (text) sessionStorage.setItem(draftKey(sessionId, questionId), text);
    else sessionStorage.removeItem(draftKey(sessionId, questionId));
  } catch {
    // ignore
  }
}

export function saveLatestReport(report: unknown): void {
  sessionStorage.setItem(REPORT_KEY, JSON.stringify(report));
}

export function readLatestReport<T>(): T | null {
  try {
    const raw = sessionStorage.getItem(REPORT_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
