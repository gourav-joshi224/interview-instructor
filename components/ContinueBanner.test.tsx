import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContinueBanner } from "@/components/ContinueBanner";
import { apiFetch } from "@/lib/api";
import type { SessionSummary } from "@/lib/types";

let auth: { user: { uid: string } | null; loading: boolean; getIdToken: () => Promise<string> };
vi.mock("@/lib/auth-context", () => ({ useAuth: () => auth }));
vi.mock("@/lib/api", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api")>()), apiFetch: vi.fn() }));
const api = vi.mocked(apiFetch);

const session = (id: string, overrides: Partial<SessionSummary> = {}): SessionSummary => ({
  sessionId: id,
  mode: "standard",
  topic: "JavaScript",
  topicId: "javascript",
  level: "beginner",
  totalQuestions: 5,
  status: "in_progress",
  overallScore: null,
  readiness: null,
  resumable: true,
  answeredCount: 2,
  createdAt: null,
  ...overrides,
});

beforeEach(() => {
  api.mockReset();
  auth = { user: { uid: "u1" }, loading: false, getIdToken: async () => "t" };
});

describe("ContinueBanner", () => {
  it("offers the most recent unfinished interview with its progress", async () => {
    api.mockResolvedValueOnce([session("done", { status: "completed", resumable: false, overallScore: 80 }), session("newest"), session("older")]);
    render(<ContinueBanner />);

    expect(await screen.findByText("You have an unfinished interview")).toBeTruthy();
    expect(screen.getByText(/JavaScript · 2 of 5 answered/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /continue/i }).getAttribute("href")).toBe("/interview?session=newest");
  });

  it("does not offer sessions that cannot be continued", async () => {
    api.mockResolvedValueOnce([session("old-engine", { resumable: false })]);
    render(<ContinueBanner />);
    await waitFor(() => expect(api).toHaveBeenCalled());
    expect(screen.queryByText(/unfinished/i)).toBeNull();
  });

  it("stays out of the way when signed out, and never calls the server", () => {
    auth = { ...auth, user: null };
    render(<ContinueBanner />);
    expect(api).not.toHaveBeenCalled();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("stays silent when the request fails", async () => {
    api.mockRejectedValueOnce(new Error("offline"));
    render(<ContinueBanner />);
    await waitFor(() => expect(api).toHaveBeenCalled());
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
