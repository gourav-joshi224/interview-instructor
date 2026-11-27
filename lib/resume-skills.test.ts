import { describe, expect, it } from "vitest";
import { decodeSkills, encodeSkill } from "@/lib/resume-skills";

describe("resume skill URL encoding", () => {
  it("round-trips a skill with and without subtopics", () => {
    const skills = [
      { topicId: "nodejs", strength: "core" as const, subtopicIds: ["streams-buffers", "http-middleware"] },
      { topicId: "caching", strength: "used" as const, subtopicIds: [] },
    ];
    expect(decodeSkills(skills.map(encodeSkill))).toEqual(skills);
  });

  it("ignores malformed, unknown-strength and duplicate entries", () => {
    expect(decodeSkills(["", "nodejs", "nodejs|expert|a", "|core|a", "apis|core|rest-http-basics", "apis|used|status-errors"])).toEqual([
      { topicId: "apis", strength: "core", subtopicIds: ["rest-http-basics"] },
    ]);
  });

  it("caps the number of skills so a crafted URL cannot send an oversized request", () => {
    const many = Array.from({ length: 40 }, (_, i) => `topic${i}|core|`);
    expect(decodeSkills(many)).toHaveLength(9);
  });
});
