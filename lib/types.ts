export type Level = "beginner" | "intermediate" | "advanced";

export type CurriculumSubtopic = { id: string; label: string };

export type CurriculumTopic = {
  id: string;
  label: string;
  description: string;
  subtopics: CurriculumSubtopic[];
};

export type CurriculumLevel = { id: Level; label: string; description: string };

export type Curriculum = {
  levels: CurriculumLevel[];
  topics: CurriculumTopic[];
  limits: { minQuestions: number; maxQuestions: number };
};

export type SessionMode = "standard" | "resume";

export type SkillStrength = "core" | "used" | "mentioned";

/** A skill the user confirmed for a resume interview. */
export type ResumeSkillSelection = {
  topicId: string;
  subtopicIds: string[];
  strength: SkillStrength;
};

export type ResumeSkill = ResumeSkillSelection & {
  topic: string;
  evidence: string;
};

export type ResumeProfile = {
  roleSummary: string;
  yearsExperience: number | null;
  suggestedLevel: Level;
  skills: ResumeSkill[];
  unmapped: string[];
};

export type QuestionType = "concept" | "scenario" | "debugging" | "design" | "tradeoff" | "coding";

export type SessionPosition = {
  done: boolean;
  totalQuestions: number;
  questionNumber: number;
  question?: string;
  questionId?: string;
  /** What the current question is about and how it is asked. */
  subtopic?: string;
  type?: QuestionType;
};

export type StartSessionResponse = SessionPosition & {
  sessionId: string;
  mode: SessionMode;
  topic: string;
  level: Level;
};

export type ProgressResponse = SessionPosition & { ok: boolean };

export type SessionState = SessionPosition & {
  sessionId: string;
  status: "in_progress" | "completed";
  topic: string;
  level: Level;
  answeredCount: number;
  focus: string[];
};

export type SessionAnswer = { questionId: string; question: string; answer: string };

export type PointVerdict = "covered" | "partial" | "missed";

export type QuestionResult = {
  questionId: string;
  topicId: string;
  subtopicId: string;
  score: number;
  concept: string;
  subtopic: string;
  attempt: "attempted" | "skipped";
  points: Array<{ point: string; verdict: PointVerdict }>;
  strengths: string[];
  misconceptions: string[];
  idealAnswer: string;
  feedback: { explanationForUser: string; missingConcepts: string[] };
  missedCheckpoints: string[];
};

export type Readiness = "not_ready" | "developing" | "interview_ready" | "strong";

export type InterviewFinalReport = {
  overallScore: number;
  readiness: Readiness;
  strengths: string[];
  weakAreas: string[];
  communicationFeedback: string;
  technicalFeedback: string;
  improvementPlan: string;
  skillBreakdown: Array<{ skill: string; score: number }>;
  learningResources: Array<{ title: string; url: string; reason?: string }>;
};

export type FinishResponse = {
  sessionId: string;
  mode: SessionMode;
  topic: string;
  topicId: string;
  topicIds: string[];
  level: Level;
  totalQuestions: number;
  answers: SessionAnswer[];
  status: "completed";
  report: InterviewFinalReport;
  questionResults: QuestionResult[];
};

export type SessionSummary = {
  sessionId: string;
  mode: SessionMode;
  topic: string;
  topicId: string;
  level: Level;
  totalQuestions: number;
  status: "completed" | "in_progress";
  overallScore: number | null;
  readiness: Readiness | null;
  /** Unfinished and created by the current engine, so it can be continued. */
  resumable: boolean;
  answeredCount: number;
  createdAt: string | null;
};
