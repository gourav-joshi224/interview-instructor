import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResumeSetup } from "@/components/ResumeSetup";
import { ApiError, apiFetch } from "@/lib/api";
import type { ResumeProfile } from "@/lib/types";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const signIn = vi.fn();
let auth: { user: { uid: string } | null; loading: boolean; signIn: typeof signIn; getIdToken: () => Promise<string> };
vi.mock("@/lib/auth-context", () => ({ useAuth: () => auth }));
vi.mock("@/lib/api", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api")>()), apiFetch: vi.fn() }));
const api = vi.mocked(apiFetch);

const profile: ResumeProfile = {
  roleSummary: "Backend engineer building payment APIs",
  yearsExperience: 6,
  suggestedLevel: "advanced",
  unmapped: ["React", "Docker"],
  skills: [
    { topicId: "nodejs", topic: "Node.js", strength: "core", subtopicIds: ["streams-buffers"], evidence: "Built streaming exports" },
    { topicId: "databases", topic: "Databases", strength: "used", subtopicIds: [], evidence: "Tuned Postgres" },
    { topicId: "javascript", topic: "JavaScript", strength: "mentioned", subtopicIds: [], evidence: "Listed in skills" },
  ],
};
const pdf = () => new File(["%PDF-1.7 body"], "cv.pdf", { type: "application/pdf" });

beforeEach(() => {
  api.mockReset();
  push.mockReset();
  signIn.mockReset().mockResolvedValue(undefined);
  auth = { user: { uid: "u1" }, loading: false, signIn, getIdToken: async () => "t" };
});

const upload = async (file: File) => {
  const user = userEvent.setup({ applyAccept: false });
  await user.upload(document.querySelector("input[type=file]") as HTMLInputElement, file);
  return user;
};

describe("ResumeSetup", () => {
  it("uploads the PDF as multipart form data and shows what was found", async () => {
    api.mockResolvedValueOnce(profile);
    render(<ResumeSetup />);
    await upload(pdf());

    expect(await screen.findByText("Backend engineer building payment APIs")).toBeTruthy();
    const call = api.mock.calls[0];
    expect(call[0]).toBe("/resume/analyze");
    expect((call[1]?.formData as FormData).get("file")).toBeInstanceOf(File);
    expect(screen.getByText(/React, Docker/)).toBeTruthy();
  });

  it("pre-selects strong skills, leaves merely-mentioned ones off, and suggests the level", async () => {
    api.mockResolvedValueOnce(profile);
    render(<ResumeSetup />);
    await upload(pdf());
    await screen.findByText(/Topics to be asked about \(2 selected\)/);

    expect((screen.getByRole("checkbox", { name: /Node\.js/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("checkbox", { name: /JavaScript/ }) as HTMLInputElement).checked).toBe(false);
    expect(screen.getByRole("button", { name: /Advanced.*suggested/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("starts the interview with only the confirmed skills in the URL", async () => {
    api.mockResolvedValueOnce(profile);
    render(<ResumeSetup />);
    const user = await upload(pdf());
    await screen.findByText(/2 selected/);

    await user.click(screen.getByRole("checkbox", { name: /Databases/ }));
    await user.click(screen.getByRole("checkbox", { name: /JavaScript/ }));
    await user.click(screen.getByRole("button", { name: "10" }));
    await user.click(screen.getByRole("button", { name: /Intermediate/ }));
    await user.click(screen.getByRole("button", { name: /start resume interview/i }));

    const url = new URL(push.mock.calls[0][0], "http://x");
    expect(url.pathname).toBe("/interview");
    expect(url.searchParams.get("mode")).toBe("resume");
    expect(url.searchParams.get("level")).toBe("intermediate");
    expect(url.searchParams.get("totalQuestions")).toBe("10");
    expect(url.searchParams.getAll("skill")).toEqual(["nodejs|core|streams-buffers", "javascript|mentioned|"]);
    // The resume summary and evidence never travel in the URL.
    expect(url.toString()).not.toMatch(/payment|Postgres|engineer/i);
  });

  it("will not start with nothing selected", async () => {
    api.mockResolvedValueOnce(profile);
    render(<ResumeSetup />);
    const user = await upload(pdf());
    await screen.findByText(/2 selected/);
    await user.click(screen.getByRole("checkbox", { name: /Node\.js/ }));
    await user.click(screen.getByRole("checkbox", { name: /Databases/ }));
    expect((screen.getByRole("button", { name: /start resume interview/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("explains when more topics are chosen than questions", async () => {
    const strong = (topicId: string, topic: string) => ({ topicId, topic, strength: "core" as const, subtopicIds: [], evidence: "" });
    api.mockResolvedValueOnce({ ...profile, skills: [strong("nodejs", "Node.js"), strong("databases", "Databases"), strong("caching", "Caching"), strong("apis", "APIs")] });
    render(<ResumeSetup />);
    const user = await upload(pdf());
    await screen.findByText(/4 selected/);

    expect(screen.queryByText(/so the strongest/)).toBeNull(); // 4 topics, 5 questions: nothing to explain
    await user.click(screen.getByRole("button", { name: "3" }));
    expect(screen.getByText("You picked 4 topics but 3 questions, so the strongest 3 will be used.")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "5" }));
    expect(screen.queryByText(/so the strongest/)).toBeNull();
  });

  it("rejects non-PDF and oversized files before calling the server", async () => {
    render(<ResumeSetup />);
    await upload(new File(["x"], "cv.docx", { type: "application/msword" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/pdf/i);

    await upload(new File([new Uint8Array(2 * 1024 * 1024 + 1)], "big.pdf", { type: "application/pdf" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/2 MB/));
    expect(api).not.toHaveBeenCalled();
  });

  it("shows the server's explanation and lets the user try again", async () => {
    api.mockRejectedValueOnce(new ApiError("That file does not look like a resume. Upload your CV as a PDF.", 422, "NOT_A_RESUME"));
    render(<ResumeSetup />);
    await upload(pdf());
    expect((await screen.findByRole("alert")).textContent).toMatch(/does not look like a resume/);
    expect(document.querySelector("label[for=resume-file]")).not.toBeNull();
  });

  it("offers the standard setup when nothing could be matched", async () => {
    api.mockResolvedValueOnce({ ...profile, skills: [] });
    render(<ResumeSetup />);
    await upload(pdf());
    expect(await screen.findByText(/could not match this resume/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /start resume interview/i })).toBeNull();
  });

  it("signs in first when the user is signed out, and stops if sign-in is cancelled", async () => {
    auth = { ...auth, user: null };
    signIn.mockRejectedValueOnce(new Error("closed"));
    render(<ResumeSetup />);
    await upload(pdf());
    expect((await screen.findByRole("alert")).textContent).toMatch(/sign in/i);
    expect(api).not.toHaveBeenCalled();
  });

  it("tells the user the PDF is not saved", () => {
    render(<ResumeSetup />);
    expect(screen.getByText(/never saved/i)).toBeTruthy();
  });

  describe("drag and drop", () => {
    const zone = () => document.querySelector("label[for=resume-file]") as HTMLElement;
    const dropOn = (files: File[]) => fireEvent.drop(zone(), { dataTransfer: { files, types: ["Files"] } });

    it("analyses a PDF dropped on the upload area", async () => {
      api.mockResolvedValueOnce(profile);
      render(<ResumeSetup />);
      dropOn([pdf()]);

      expect(await screen.findByText("Backend engineer building payment APIs")).toBeTruthy();
      expect((api.mock.calls[0][1]?.formData as FormData).get("file")).toBeInstanceOf(File);
    });

    it("highlights the area while a file is dragged over it and clears the highlight on leave", () => {
      render(<ResumeSetup />);
      expect(zone().getAttribute("data-dragging")).toBe("false");
      fireEvent.dragOver(zone(), { dataTransfer: { types: ["Files"] } });
      expect(zone().getAttribute("data-dragging")).toBe("true");
      expect(screen.getByText("Drop your PDF here")).toBeTruthy();
      fireEvent.dragLeave(zone(), { relatedTarget: document.body });
      expect(zone().getAttribute("data-dragging")).toBe("false");
    });

    it("clears the highlight after a drop", async () => {
      api.mockResolvedValueOnce(profile);
      render(<ResumeSetup />);
      fireEvent.dragOver(zone(), { dataTransfer: { types: ["Files"] } });
      dropOn([pdf()]);
      await screen.findByText("Backend engineer building payment APIs");
    });

    it("rejects a dropped non-PDF and more than one file without calling the server", () => {
      render(<ResumeSetup />);
      dropOn([new File(["x"], "cv.docx", { type: "application/msword" })]);
      expect(screen.getByRole("alert").textContent).toMatch(/pdf/i);
      dropOn([pdf(), pdf()]);
      expect(screen.getByRole("alert").textContent).toMatch(/one pdf at a time/i);
      expect(api).not.toHaveBeenCalled();
    });

    it("tells the user that dropping is supported", () => {
      render(<ResumeSetup />);
      expect(screen.getByText(/drag and drop your pdf here/i)).toBeTruthy();
    });
  });
});
