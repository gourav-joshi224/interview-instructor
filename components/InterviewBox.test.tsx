import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InterviewBox } from "@/components/InterviewBox";
import { ApiError, apiFetch } from "@/lib/api";
import { writeActiveSession } from "@/lib/active-session";

const push = vi.fn();
let params = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => params,
}));

const auth = { user: { uid: "u1", name: "Ada", email: "a@x.dev" }, loading: false, signIn: vi.fn(), getIdToken: async () => "token" };
vi.mock("@/lib/auth-context", () => ({ useAuth: () => auth }));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return { ...actual, apiFetch: vi.fn() };
});

const api = vi.mocked(apiFetch);

const SETUP = "topic=dsa&level=beginner&subtopics=hashing,heaps&focus=hash+tables&totalQuestions=2";
const SIGNATURE = "standard|dsa|beginner|hashing,heaps|hash tables|2|";

const started = {
  sessionId: "s1",
  topic: "DSA",
  level: "beginner",
  done: false,
  totalQuestions: 2,
  questionNumber: 1,
  question: "What is the average time complexity of a hash map lookup, and why?",
  questionId: "dsa.hashing::aaaa",
};
const second = {
  ok: true,
  done: false,
  totalQuestions: 2,
  questionNumber: 2,
  question: "Why does binary search need a sorted array?",
  questionId: "dsa.sorting::bbbb",
};
const finished = {
  sessionId: "s1",
  topic: "DSA",
  topicId: "dsa",
  level: "beginner",
  totalQuestions: 2,
  answers: [],
  status: "completed",
  report: { overallScore: 72 },
  questionResults: [],
};

const lastCall = (path: string) => api.mock.calls.filter(([url]) => url === path).at(-1);

beforeEach(() => {
  api.mockReset();
  push.mockReset();
  params = new URLSearchParams(SETUP);
});

describe("InterviewBox", () => {
  it("starts a session with the chosen setup and shows the first question", async () => {
    api.mockResolvedValueOnce(started);
    render(<InterviewBox />);

    expect(await screen.findByText(/average time complexity of a hash map lookup/i)).toBeTruthy();
    expect(screen.getByText("Question 1 of 2")).toBeTruthy();
    expect(lastCall("/session/start")?.[1]?.body).toEqual({
      topic: "dsa",
      level: "beginner",
      totalQuestions: 2,
      subtopics: ["hashing", "heaps"],
      focus: ["hash tables"],
    });
  });

  it("starts exactly one session even under React strict mode", async () => {
    api.mockResolvedValue(started);
    render(
      <StrictMode>
        <InterviewBox />
      </StrictMode>,
    );
    await screen.findByText(/hash map lookup/i);
    expect(api.mock.calls.filter(([url]) => url === "/session/start")).toHaveLength(1);
  });

  it("walks through the questions and finishes into the report page", async () => {
    const user = userEvent.setup();
    api.mockResolvedValueOnce(started).mockResolvedValueOnce(second).mockResolvedValueOnce({ ...second, done: true, question: undefined, questionId: undefined }).mockResolvedValueOnce(finished);
    render(<InterviewBox />);

    await user.type(await screen.findByLabelText("Your answer"), "Hashing gives constant time on average.");
    await user.click(screen.getByRole("button", { name: /next question/i }));

    expect(await screen.findByText(/binary search need a sorted array/i)).toBeTruthy();
    expect(screen.getByText("Question 2 of 2")).toBeTruthy();
    expect(lastCall("/session/progress")?.[1]?.body).toEqual({
      sessionId: "s1",
      questionId: "dsa.hashing::aaaa",
      answer: "Hashing gives constant time on average.",
    });

    await user.type(screen.getByLabelText("Your answer"), "It halves the search range each step.");
    await user.click(screen.getByRole("button", { name: /finish interview/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/result"));
    expect(lastCall("/session/finish")?.[1]?.body).toEqual({ sessionId: "s1" });
    expect(JSON.parse(sessionStorage.getItem("latest-interview-report") ?? "{}").report.overallScore).toBe(72);
    expect(JSON.parse(localStorage.getItem("ig_scores_dsa") ?? "[]")[0]).toMatchObject({ score: 72, level: "beginner" });
    expect(sessionStorage.getItem("ig_active_session")).toBeNull();
  });

  it("submits with Ctrl+Enter", async () => {
    const user = userEvent.setup();
    api.mockResolvedValueOnce(started).mockResolvedValueOnce(second);
    render(<InterviewBox />);

    await user.type(await screen.findByLabelText("Your answer"), "An answer{Control>}{Enter}{/Control}");
    expect(await screen.findByText(/binary search/i)).toBeTruthy();
  });

  it("sends the skip marker when the user does not know", async () => {
    const user = userEvent.setup();
    api.mockResolvedValueOnce(started).mockResolvedValueOnce(second);
    render(<InterviewBox />);

    await user.click(await screen.findByRole("button", { name: /i don.t know this one/i }));
    await screen.findByText(/binary search/i);
    expect(lastCall("/session/progress")?.[1]?.body).toMatchObject({ answer: "[skipped]" });
  });

  it("will not submit an empty answer", async () => {
    api.mockResolvedValueOnce(started);
    render(<InterviewBox />);
    const button = await screen.findByRole("button", { name: /next question/i });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(api.mock.calls.filter(([url]) => url === "/session/progress")).toHaveLength(0);
  });

  it("resumes the active session after a refresh instead of starting a new one", async () => {
    writeActiveSession("s1", SIGNATURE);
    sessionStorage.setItem("ig_draft_s1_dsa.sorting::bbbb", "half written answer");
    api.mockResolvedValueOnce({
      sessionId: "s1",
      status: "in_progress",
      topic: "DSA",
      level: "beginner",
      answeredCount: 1,
      focus: [],
      done: false,
      totalQuestions: 2,
      questionNumber: 2,
      question: second.question,
      questionId: second.questionId,
    });
    render(<InterviewBox />);

    expect(await screen.findByText(/binary search need a sorted array/i)).toBeTruthy();
    expect(screen.getByText("Question 2 of 2")).toBeTruthy();
    expect((screen.getByLabelText("Your answer") as HTMLTextAreaElement).value).toBe("half written answer");
    expect(api.mock.calls.some(([url]) => url === "/session/start")).toBe(false);
  });

  it("starts fresh when the remembered session no longer exists", async () => {
    writeActiveSession("gone", SIGNATURE);
    api.mockRejectedValueOnce(new ApiError("gone", 404, "SESSION_NOT_FOUND")).mockResolvedValueOnce(started);
    render(<InterviewBox />);
    expect(await screen.findByText(/hash map lookup/i)).toBeTruthy();
  });

  it("goes straight to grading when every answer was saved before the refresh", async () => {
    writeActiveSession("s1", SIGNATURE);
    api
      .mockResolvedValueOnce({ sessionId: "s1", status: "in_progress", topic: "DSA", level: "beginner", answeredCount: 2, focus: [], done: true, totalQuestions: 2, questionNumber: 2 })
      .mockResolvedValueOnce(finished);
    render(<InterviewBox />);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/result"));
  });

  it("shows a readable error with a retry when the session cannot start", async () => {
    const user = userEvent.setup();
    api.mockRejectedValueOnce(new ApiError("The AI service is busy right now. Please try again in a moment.", 503, "AI_UNAVAILABLE")).mockResolvedValueOnce(started);
    render(<InterviewBox />);

    expect(await screen.findByText(/ai service is busy/i)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText(/hash map lookup/i)).toBeTruthy();
    expect(api.mock.calls.filter(([url]) => url === "/session/start")).toHaveLength(2);
  });

  it("keeps the answer and lets the user retry when saving fails", async () => {
    const user = userEvent.setup();
    api.mockResolvedValueOnce(started).mockRejectedValueOnce(new ApiError("Could not reach the server.", 0, "NETWORK")).mockResolvedValueOnce(second);
    render(<InterviewBox />);

    const box = await screen.findByLabelText("Your answer");
    await user.type(box, "My careful answer");
    await user.click(screen.getByRole("button", { name: /next question/i }));

    expect(await screen.findByText(/could not reach the server/i)).toBeTruthy();
    expect((screen.getByLabelText("Your answer") as HTMLTextAreaElement).value).toBe("My careful answer");

    await user.click(screen.getByRole("button", { name: /next question/i }));
    expect(await screen.findByText(/binary search/i)).toBeTruthy();
  });

  it("retries only grading, not the answers, when grading fails after the last answer", async () => {
    const user = userEvent.setup();
    params = new URLSearchParams("topic=dsa&level=beginner&totalQuestions=1");
    api
      .mockResolvedValueOnce({ ...started, totalQuestions: 1 })
      .mockResolvedValueOnce({ ok: true, done: true, totalQuestions: 1, questionNumber: 1 })
      .mockRejectedValueOnce(new ApiError("The AI service is busy right now.", 503, "AI_UNAVAILABLE"))
      .mockResolvedValueOnce(finished);
    render(<InterviewBox />);

    await user.type(await screen.findByLabelText("Your answer"), "Constant time on average.");
    await user.click(screen.getByRole("button", { name: /finish interview/i }));
    await user.click(await screen.findByRole("button", { name: /try grading again/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/result"));
    expect(api.mock.calls.filter(([url]) => url === "/session/progress")).toHaveLength(1);
    expect(api.mock.calls.filter(([url]) => url === "/session/finish")).toHaveLength(2);
  });

  it("renders fenced code in a question as code", async () => {
    api.mockResolvedValueOnce({ ...started, question: "What does this print?\n```js\nconsole.log(typeof null)\n```" });
    render(<InterviewBox />);
    const code = await screen.findByText("console.log(typeof null)");
    expect(code.closest("pre")).not.toBeNull();
  });

  it("asks for setup when topic or level is missing", async () => {
    params = new URLSearchParams("topic=dsa");
    render(<InterviewBox />);
    expect(await screen.findByText(/start from the setup screen/i)).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it("ignores an invalid level instead of sending it to the server", async () => {
    params = new URLSearchParams("topic=dsa&level=epic&totalQuestions=3");
    render(<InterviewBox />);
    expect(await screen.findByText(/start from the setup screen/i)).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it("starts a resume interview with the confirmed skills and no topic", async () => {
    params = new URLSearchParams("mode=resume&level=advanced&totalQuestions=4&skill=nodejs%7Ccore%7Cstreams-buffers&skill=databases%7Cused%7C");
    api.mockResolvedValueOnce({ ...started, mode: "resume", topic: "Resume interview", level: "advanced", totalQuestions: 4, questionId: "nodejs.streams-buffers::aaaa" });
    render(<InterviewBox />);

    expect(await screen.findByText("Resume interview", { exact: false })).toBeTruthy();
    expect(lastCall("/session/start")?.[1]?.body).toEqual({
      mode: "resume",
      level: "advanced",
      totalQuestions: 4,
      skills: [
        { topicId: "nodejs", strength: "core", subtopicIds: ["streams-buffers"] },
        { topicId: "databases", strength: "used", subtopicIds: [] },
      ],
    });
  });

  it("asks for setup when a resume interview has no valid skills", async () => {
    params = new URLSearchParams("mode=resume&level=beginner&totalQuestions=3&skill=nodejs%7Cexpert%7C");
    render(<InterviewBox />);
    expect(await screen.findByText(/at least one skill from your resume/i)).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it("keeps a resume session separate from a standard one with the same level and count", async () => {
    writeActiveSession("standard-session", "standard|dsa|beginner|||3|");
    params = new URLSearchParams("mode=resume&level=beginner&totalQuestions=3&skill=apis%7Ccore%7C");
    api.mockResolvedValueOnce({ ...started, mode: "resume", topic: "Resume interview", totalQuestions: 3 });
    render(<InterviewBox />);
    await screen.findByText(/hash map lookup/i);
    expect(api.mock.calls.some(([url]) => String(url).startsWith("/session/standard-session"))).toBe(false);
    expect(lastCall("/session/start")).toBeTruthy();
  });

  it("shows what each question is about and how it is asked", async () => {
    api.mockResolvedValueOnce({ ...started, subtopic: "Scope & closures", type: "scenario" });
    render(<InterviewBox />);
    expect(await screen.findByText("Scope & closures")).toBeTruthy();
    expect(screen.getByText("Scenario")).toBeTruthy();
  });

  it("renders code and key terms inside the question as formatted text, with no raw markers", async () => {
    api.mockResolvedValueOnce({ ...started, question: "A **counter** declares `let count = 0` and returns an inner function. What happens to `count` across calls?" });
    const { container } = render(<InterviewBox />);
    await screen.findByLabelText("Your answer");
    expect(Array.from(container.querySelectorAll("code.rt-code")).map((node) => node.textContent)).toEqual(["let count = 0", "count"]);
    expect(container.querySelector("strong.rt-term")?.textContent).toBe("counter");
    expect(container.textContent).not.toMatch(/`|\*\*/);
  });

  it("gives the answer box real height instead of the one-line field default", async () => {
    api.mockResolvedValueOnce(started);
    render(<InterviewBox />);
    const box = await screen.findByLabelText("Your answer");
    expect(box.className).toMatch(/!min-h-\[\d{3}px\]/);
  });

  it("continues an unfinished session opened from the dashboard", async () => {
    params = new URLSearchParams("session=s9");
    api.mockResolvedValueOnce({
      sessionId: "s9", mode: "resume", status: "in_progress", topic: "Resume interview", level: "intermediate", answeredCount: 2, focus: [],
      done: false, totalQuestions: 5, questionNumber: 3, question: "Why does binary search need a sorted array?", questionId: "dsa.x::cc", subtopic: "Sorting & binary search", type: "concept",
    });
    render(<InterviewBox />);

    expect(await screen.findByText(/binary search need a sorted array/i)).toBeTruthy();
    expect(screen.getByText("Question 3 of 5")).toBeTruthy();
    expect(screen.getByText(/Resume interview/)).toBeTruthy();
    expect(api.mock.calls.map(([url]) => url)).toEqual(["/session/s9"]);
  });

  it("opens the saved report when the session is already finished", async () => {
    params = new URLSearchParams("session=s10");
    api
      .mockResolvedValueOnce({ sessionId: "s10", mode: "standard", status: "completed", topic: "DSA", level: "beginner", answeredCount: 5, focus: [], done: true, totalQuestions: 5, questionNumber: 5 })
      .mockResolvedValueOnce(finished);
    render(<InterviewBox />);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/result"));
    expect(lastCall("/session/finish")?.[1]?.body).toEqual({ sessionId: "s10" });
    expect(api.mock.calls.some(([url]) => url === "/session/start")).toBe(false);
  });

  it("never silently starts a different session when the requested one cannot be opened", async () => {
    params = new URLSearchParams("session=gone");
    api.mockRejectedValueOnce(new ApiError("This session no longer exists.", 404, "SESSION_NOT_FOUND"));
    render(<InterviewBox />);

    expect((await screen.findByRole("alert")).textContent).toMatch(/could not be opened/i);
    expect(api.mock.calls.some(([url]) => url === "/session/start")).toBe(false);
  });

  it("offers a way to save and leave, pointing at the dashboard where the round can be continued", async () => {
    api.mockResolvedValueOnce(started);
    render(<InterviewBox />);
    const link = await screen.findByRole("link", { name: /save and exit/i });
    expect(link.getAttribute("href")).toBe("/dashboard");
  });
});
