import type { ResumeSkillSelection, SkillStrength } from "@/lib/types";

const STRENGTHS: SkillStrength[] = ["core", "used", "mentioned"];
const MAX_SKILLS = 9;

/** One URL parameter per skill: "topicId|strength|subtopic1,subtopic2". Keeps resume sessions refresh-safe without storing anything. */
export function encodeSkill(skill: ResumeSkillSelection): string {
  return `${skill.topicId}|${skill.strength}|${skill.subtopicIds.join(",")}`;
}

export function decodeSkills(values: string[]): ResumeSkillSelection[] {
  const seen = new Set<string>();
  const skills: ResumeSkillSelection[] = [];
  for (const value of values.slice(0, MAX_SKILLS)) {
    const [topicId, strength, subtopics = ""] = value.split("|");
    if (!topicId || seen.has(topicId) || !STRENGTHS.includes(strength as SkillStrength)) continue;
    seen.add(topicId);
    skills.push({
      topicId,
      strength: strength as SkillStrength,
      subtopicIds: subtopics.split(",").map((item) => item.trim()).filter(Boolean),
    });
  }
  return skills;
}
