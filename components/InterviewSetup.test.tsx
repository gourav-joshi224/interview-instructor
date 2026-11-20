import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InterviewSetup } from "@/components/InterviewSetup";
import type { Curriculum } from "@/lib/types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const signIn = vi.fn();
let auth: { user: { uid: string } | null; loading: boolean; signIn: typeof signIn };
vi.mock("@/lib/auth-context", () => ({ useAuth: () => auth }));

const curriculum: Curriculum = {
  limits: { minQuestions: 1, maxQuestions: 10 },
  levels: [
    { id: "beginner", label: "Beginner", description: "Learner" },
    { id: "intermediate", label: "Intermediate", description: "Working engineer" },
    { id: "advanced", label: "Advanced", description: "Senior" },
  ],
  topics: [
    { id: "dsa", label: "DSA", description: "Data structures and algorithms", subtopics: [{ id: "hashing", label: "Hash maps & sets" }, { id: "heaps", label: "Heaps" }] },
    { id: "caching", label: "Caching", description: "Cache patterns", subtopics: [{ id: "eviction-ttl", label: "Eviction policies" }] },
  ],
};
let curriculumState: { curriculum: Curriculum | null; error: string; retry: () => void };
vi.mock("@/lib/use-curriculum", () => ({ useCurriculum: () => curriculumState }));

beforeEach(() => {
  push.mockReset();
  signIn.mockReset().mockResolvedValue(undefined);
  auth = { user: { uid: "u1" }, loading: false, signIn };
  curriculumState = { curriculum, error: "", retry: vi.fn() };
});

describe("InterviewSetup", () => {
  it("lists the topics the backend offers, including DSA", () => {
    render(<InterviewSetup />);
    expect(screen.getByRole("button", { name: /DSA/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Caching/ })).toBeTruthy();
    expect(screen.queryByText(/^Java$/)).toBeNull();
  });

  it("will not move on without a topic, or past step two without a level", async () => {
    const user = userEvent.setup();
    render(<InterviewSetup />);

    await user.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/choose a topic/i);

    await user.click(screen.getByRole("button", { name: /DSA/ }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/choose a level/i);
  });

  it("builds the interview URL from topic, level, subtopics and question count", async () => {
    const user = userEvent.setup();
    render(<InterviewSetup />);

    await user.click(screen.getByRole("button", { name: /DSA/ }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /Beginner/ }));
    await user.click(screen.getByRole("button", { name: "Hash maps & sets" }));
    await user.click(screen.getByRole("button", { name: /Heaps/ }));
    await user.click(screen.getByRole("button", { name: /^3\s*Quick check/ }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /start interview/i }));

    await waitFor(() => expect(push).toHaveBeenCalled());
    const url = new URL(push.mock.calls[0][0], "http://x");
    expect(url.pathname).toBe("/interview");
    expect(Object.fromEntries(url.searchParams)).toEqual({ topic: "dsa", level: "beginner", totalQuestions: "3", subtopics: "hashing,heaps" });
  });

  it("clears chosen subtopics when the topic changes so none leak into the new topic", async () => {
    const user = userEvent.setup();
    render(<InterviewSetup />);

    await user.click(screen.getByRole("button", { name: /DSA/ }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: "Hash maps & sets" }));
    await user.click(screen.getByRole("button", { name: /previous step/i }));
    await user.click(screen.getByRole("button", { name: /Caching/ }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /Advanced/ }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /start interview/i }));

    const url = new URL(push.mock.calls[0][0], "http://x");
    expect(url.searchParams.get("topic")).toBe("caching");
    expect(url.searchParams.has("subtopics")).toBe(false);
  });

  it("signs the user in before starting when they are signed out", async () => {
    const user = userEvent.setup();
    auth = { user: null, loading: false, signIn };
    signIn.mockImplementation(async () => {
      auth = { user: { uid: "u1" }, loading: false, signIn };
    });
    render(<InterviewSetup />);

    await user.click(screen.getByRole("button", { name: /DSA/ }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /Beginner/ }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /sign in and start/i }));

    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it("stays on the page and explains when sign-in is cancelled", async () => {
    const user = userEvent.setup();
    auth = { user: null, loading: false, signIn };
    signIn.mockRejectedValue(new Error("popup closed"));
    render(<InterviewSetup />);

    await user.click(screen.getByRole("button", { name: /DSA/ }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /Beginner/ }));
    await user.click(screen.getByRole("button", { name: /continue/i }));
    await user.click(screen.getByRole("button", { name: /sign in and start/i }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/sign in with google/i);
    expect(push).not.toHaveBeenCalled();
  });

  it("pre-fills a weak-area retry, jumps to review, and passes the focus along", async () => {
    const user = userEvent.setup();
    render(<InterviewSetup retryParams={{ topic: "dsa", level: "intermediate", totalQuestions: 5, focus: ["hash collisions", "heap invariants"] }} />);

    expect(await screen.findByText("hash collisions • heap invariants")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /start interview/i }));

    const url = new URL(push.mock.calls[0][0], "http://x");
    expect(url.searchParams.get("level")).toBe("intermediate");
    expect(url.searchParams.getAll("focus")).toEqual(["hash collisions", "heap invariants"]);
  });

  it("shows a retry when the topic list cannot be loaded", async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    curriculumState = { curriculum: null, error: "Could not reach the server.", retry };
    render(<InterviewSetup />);

    expect(screen.getByText(/could not load topics/i)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /^retry$/i }));
    expect(retry).toHaveBeenCalled();
  });
});
