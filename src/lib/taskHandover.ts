// Questions and scoring rules for the Human-AI Task Handover Check (/task-handover).

export const STORAGE_KEY = "task-handover-check-v1";

export type Answer = "proven" | "partly" | "no" | "unknown";
export type CheckId = "describe" | "judge" | "contain" | "watch" | "resume";
export type Result = "Hand over" | "Trial with review" | "Keep with people";
export type Confidence = "High" | "Medium" | "Low";

export const ANSWER_ORDER: Answer[] = ["proven", "partly", "no", "unknown"];
const POINTS: Record<Answer, number> = { proven: 2, partly: 1, no: 0, unknown: 0 };
export const MAX_SCORE = 4;

export interface Question { id: string; ask: string; help: string; options: Record<Answer, string> }
export interface Check { id: CheckId; name: string; meaning: string; next: string; questions: [Question, Question] }

const UNKNOWN = "I don't know";

export const CHECKS: Check[] = [
  {
    id: "describe",
    name: "Describe",
    meaning: "The task is written down well enough to follow.",
    next: "Write the steps and the usual exceptions on one page, then ask someone new to follow it.",
    questions: [
      {
        id: "steps",
        ask: "Could a new hire do this task from written steps?",
        help: "If the steps live in someone's head, an agent has to guess them.",
        options: { proven: "Yes, someone new has done it that way", partly: "Mostly, but they would need to ask", no: "No, it isn't written down", unknown: UNKNOWN },
      },
      {
        id: "exceptions",
        ask: "Are the common exceptions written down?",
        help: "Think of the odd cases that make an experienced person slow down.",
        options: { proven: "Yes, with what to do for each", partly: "Some of them", no: "No", unknown: UNKNOWN },
      },
    ],
  },
  {
    id: "judge",
    name: "Judge",
    meaning: "People can tell good work from bad.",
    next: "Have two people mark the same 20 past cases. Settle where they disagree, and keep the set as your test.",
    questions: [
      {
        id: "agree",
        ask: "Would two experienced people agree on what a good result looks like?",
        help: "If they would argue about it, you can't tell whether the agent got it right.",
        options: { proven: "Yes, we've compared and they agree", partly: "Usually", no: "No, it depends who you ask", unknown: UNKNOWN },
      },
      {
        id: "examples",
        ask: "Do you have past examples to test the agent on?",
        help: "Real cases with known right answers, including a few hard ones.",
        options: { proven: "Yes, with the right answers marked", partly: "Past cases, but not marked", no: "No", unknown: UNKNOWN },
      },
    ],
  },
  {
    id: "contain",
    name: "Contain",
    meaning: "A mistake stays small and can be undone.",
    next: "Limit the agent to drafts or read-only access until you have tested how to undo a mistake.",
    questions: [
      {
        id: "undo",
        ask: "If the agent gets it wrong, can you undo it?",
        help: "A draft is easy to undo. A sent payment or a deleted record may not be.",
        options: { proven: "Yes, we've tested undoing it", partly: "Yes, but it's slow or costly", no: "No", unknown: UNKNOWN },
      },
      {
        id: "access",
        ask: "Can the agent reach only what this task needs?",
        help: "Include systems, data, spending and who it can contact.",
        options: { proven: "Yes, limits are set and checked", partly: "Some limits are set", no: "No, it has wide access", unknown: UNKNOWN },
      },
    ],
  },
  {
    id: "watch",
    name: "Watch",
    meaning: "Someone notices when it goes wrong.",
    next: "Name one reviewer, agree how many results they check each week, and give them the power to stop the agent.",
    questions: [
      {
        id: "reviewer",
        ask: "Is there a named person who will review the agent's work?",
        help: "One name with time set aside, not a team or a shared inbox.",
        options: { proven: "Yes, with time set aside", partly: "Someone, but it isn't formal", no: "No", unknown: UNKNOWN },
      },
      {
        id: "early",
        ask: "Would you spot a bad result before it affects someone?",
        help: "That someone could be a customer, a colleague or a supplier.",
        options: { proven: "Yes, a check runs before it goes out", partly: "Sometimes, or soon after", no: "No, we'd hear it from them", unknown: UNKNOWN },
      },
    ],
  },
  {
    id: "resume",
    name: "Resume",
    meaning: "People can still do the task if the agent stops.",
    next: "Have someone do the task by hand once this month, and repeat it every quarter.",
    questions: [
      {
        id: "byhand",
        ask: "If the agent stopped tomorrow, could someone do the task by hand?",
        help: "They would need the skill, the access and the time.",
        options: { proven: "Yes, more than one person", partly: "One person, or only slowly", no: "No", unknown: UNKNOWN },
      },
      {
        id: "recent",
        ask: "Has anyone done it without AI in the last three months?",
        help: "Skills fade when nobody uses them.",
        options: { proven: "Yes, start to finish", partly: "Part of it", no: "No", unknown: UNKNOWN },
      },
    ],
  },
];

export const STEPS = CHECKS.flatMap((check) => check.questions.map((question) => ({ check, question })));

export type Answers = Record<string, Answer>;
export interface Saved { task: string; answers: Answers }

/** Made-up answers for the example on the start screen. Never saved. */
export const EXAMPLE: Saved = {
  task: "Replying to refund requests",
  answers: {
    steps: "proven", exceptions: "partly",
    agree: "proven", examples: "proven",
    undo: "partly", access: "proven",
    reviewer: "proven", early: "partly",
    byhand: "proven", recent: "unknown",
  },
};

export const RESULT_TEXT: Record<Result, string> = {
  "Hand over": "Every check is backed by proof. Start, keep the reviewer in place, and run this check again if the task changes.",
  "Trial with review": "Run a small trial. A person approves every result until the gaps below are closed.",
  "Keep with people": "At least one basic is missing. Keep people on the task and fix the weakest check first.",
};

export const scoreCheck = (check: Check, answers: Answers): number =>
  check.questions.reduce((sum, q) => sum + (answers[q.id] ? POINTS[answers[q.id]] : 0), 0);

export const resultFor = (lowest: number): Result => (lowest >= 4 ? "Hand over" : lowest >= 2 ? "Trial with review" : "Keep with people");
export const confidenceFor = (unknowns: number): Confidence => (unknowns === 0 ? "High" : unknowns <= 2 ? "Medium" : "Low");

export interface Assessment {
  result: Result;
  confidence: Confidence;
  unknowns: number;
  scores: { check: Check; score: number }[];
  /** Checks that share the lowest score. Empty when every check is at full marks. */
  weakest: Check[];
  /** Checks below full marks, weakest first. */
  gaps: { check: Check; score: number }[];
}

/** Null until all ten questions are answered. */
export function assess(answers: Answers): Assessment | null {
  if (STEPS.some((s) => !answers[s.question.id])) return null;
  const scores = CHECKS.map((check) => ({ check, score: scoreCheck(check, answers) }));
  const lowest = Math.min(...scores.map((s) => s.score));
  const unknowns = STEPS.filter((s) => answers[s.question.id] === "unknown").length;
  return {
    result: resultFor(lowest),
    confidence: confidenceFor(unknowns),
    unknowns,
    scores,
    weakest: lowest === MAX_SCORE ? [] : scores.filter((s) => s.score === lowest).map((s) => s.check),
    gaps: scores.filter((s) => s.score < MAX_SCORE).sort((a, b) => a.score - b.score),
  };
}

export const confidenceText = (a: Assessment): string =>
  a.unknowns === 0
    ? "You answered every question. This is still your own view, not a test."
    : `${a.unknowns} of ${STEPS.length} answers ${a.unknowns === 1 ? "was" : "were"} "I don't know". Each one scores zero, so finding out may change the result.`;

export function summaryText(task: string, a: Assessment): string {
  return [
    `Human-AI Task Handover Check: ${task || "Untitled task"}`,
    `Result: ${a.result}`,
    `Confidence: ${a.confidence}. ${confidenceText(a)}`,
    "",
    ...a.scores.map((s) => `${s.check.name}: ${s.score} of ${MAX_SCORE}`),
    ...(a.gaps.length ? ["", "Next steps", ...a.gaps.map((g, i) => `${i + 1}. ${g.check.name}: ${g.check.next}`)] : []),
  ].join("\n");
}

/** Reads saved progress. Anything damaged is dropped rather than breaking the page. */
export function parseSaved(raw: string | null): Saved {
  const empty: Saved = { task: "", answers: {} };
  try {
    const data = JSON.parse(raw ?? "null");
    if (!data || typeof data !== "object") return empty;
    const answers: Answers = {};
    for (const { question } of STEPS) {
      const value = data.answers?.[question.id];
      if (ANSWER_ORDER.includes(value)) answers[question.id] = value;
    }
    return { task: typeof data.task === "string" ? data.task.slice(0, 120) : "", answers };
  } catch {
    return empty;
  }
}
