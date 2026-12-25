// Scoring rules for the Capability Debt Register (/capability-debt).
// Keep in step with the "How to score" tab of public/downloads/capability-debt-register.xlsx.

export type Score = 1 | 2 | 3;
export type FactorId = "criticality" | "rust" | "backup";
export type Scores = Record<FactorId, Score>;
export type Band = "Accept" | "Watch" | "Act now";

export const FACTORS: { id: FactorId; name: string; ask: string; anchors: Record<Score, string> }[] = [
  {
    id: "criticality",
    name: "Criticality",
    ask: "What breaks if no one can do it?",
    anchors: { 1: "An inconvenience", 2: "Delay, rework or unhappy customers", 3: "Safety, money or legal exposure" },
  },
  {
    id: "rust",
    name: "Rust",
    ask: "How long since someone did it without AI?",
    anchors: { 1: "This month", 2: "Within the past year", 3: "Over a year, or never" },
  },
  {
    id: "backup",
    name: "Backup gap",
    ask: "How few people could step in?",
    anchors: { 1: "Most of the team", 2: "A few people", 3: "One person or nobody" },
  },
];

export const BANDS: Record<Band, { range: string; todo: string; review: string; signOff: string }> = {
  Accept: { range: "1–8", todo: "Keep it on the register.", review: "Each quarter", signOff: "Team lead" },
  Watch: { range: "9–17", todo: "Add practice time.", review: "Each quarter, with a drill booked", signOff: "Head of the team" },
  "Act now": { range: "18+", todo: "Pay it down this quarter.", review: "Each month until it drops below 18", signOff: "Sponsor, in writing" },
};

export const debtScore = (s: Scores): number => s.criticality * s.rust * s.backup;

export const bandFor = (score: number): Band => (score >= 18 ? "Act now" : score >= 9 ? "Watch" : "Accept");
