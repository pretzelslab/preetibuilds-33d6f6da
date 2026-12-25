// Data rules for the online Capability Debt Register (/capability-debt).
// Everything lives in the visitor's own browser; nothing here talks to a server.
// Scoring and drill rules follow the "How to score" and "Run a drill" tabs of the Excel register.
import * as XLSX from "xlsx";
import { FACTORS, bandFor, debtScore, type Band, type FactorId, type Score, type Scores } from "./capabilityDebt";

export const STORAGE_KEY = "capability-debt-register-v1";
export const DETAILS_KEY = "capability-debt-register-details-v1";

export type DrillResult = "met" | "late" | "failed";
export type Decision = "Refresh" | "Upskill" | "Reskill";

export type Drill = { date: string; result: DrillResult; note: string; before: number; after: number; decision: Decision };

export type DebtTask = {
  id: string;
  task: string;
  skill: string;
  owner: string;
  scores: Partial<Scores>;
  action: string;
  drillDate: string; // YYYY-MM-DD, or "" when not booked
  drills: Drill[];
  retired: { date: string; reason: string } | null;
  sample: boolean;
  estimated: boolean; // scores came from a template and nobody has confirmed them yet
};

export const ACTIONS: { name: string; looksLike: string }[] = [
  { name: "Practice time", looksLike: "Regular AI-off work on real or past cases. Lowers Rust." },
  { name: "Rotation", looksLike: "Different people take the unassisted turn. Lowers Rust and Backup gap." },
  { name: "Shadowing", looksLike: "A newer person works beside someone who still has the skill. Lowers Backup gap." },
  { name: "Written know-how", looksLike: "Steps and judgement calls recorded, then tested by someone new. Lowers Backup gap." },
];

export const DRILL_RESULTS: { id: DrillResult; label: string; next: string }[] = [
  { id: "met", label: "Met the bar without AI", next: "Keep the current rhythm." },
  { id: "late", label: "Finished late or needed help", next: "Practise, then repeat within a month." },
  { id: "failed", label: "Could not finish", next: "Name a trainer, write the steps down and tell the risk owner." },
];

export const DECISION_TEXT: Record<Decision, string> = {
  Refresh: "The skill is needed but rusty. Practise it on real or past cases until the team meets the bar.",
  Upskill: "The skill is solid. Teach people to challenge the AI's output, not just use it.",
  Reskill: "The skill is no longer needed. Record why, retire it on purpose and move people into new work.",
};

// Local calendar date, not UTC, so "today" matches the visitor's own day.
export const isoDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const daysFromNow = (days: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return isoDate(d);
};

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const createTask = (fields: Partial<DebtTask>): DebtTask => ({
  id: newId(), task: "", skill: "", owner: "", scores: {}, action: "", drillDate: "", drills: [], retired: null, sample: false, estimated: false, ...fields,
});

export const sampleTasks = (): DebtTask[] => [
  createTask({ task: "Support ticket triage", skill: "Finding the root cause", owner: "Support team lead", scores: { criticality: 3, rust: 2, backup: 3 }, action: "Practice time", drillDate: daysFromNow(27), sample: true, estimated: true }),
  createTask({ task: "AML alert review", skill: "Judging a suspicious pattern", owner: "Financial crime lead", scores: { criticality: 3, rust: 2, backup: 2 }, action: "Rotation", drillDate: daysFromNow(55), sample: true, estimated: true }),
  createTask({ task: "Incident response", skill: "Debugging under pressure", owner: "On-call lead", scores: { criticality: 3, rust: 1, backup: 2 }, action: "Shadowing", drillDate: daysFromNow(20), sample: true, estimated: true }),
];

const FACTOR_IDS: FactorId[] = ["criticality", "rust", "backup"];
const isScore = (v: unknown): v is Score => v === 1 || v === 2 || v === 3;

export const isComplete = (s: Partial<Scores>): s is Scores => FACTOR_IDS.every((f) => isScore(s[f]));
export const scoreOf = (t: DebtTask): number | null => (isComplete(t.scores) ? debtScore(t.scores) : null);
export const bandOf = (t: DebtTask): Band | null => {
  const s = scoreOf(t);
  return s === null ? null : bandFor(s);
};
export const nameOf = (t: DebtTask): string => t.task.trim() || "Untitled task";
export const isOverdue = (t: DebtTask, today = isoDate(new Date())): boolean => !t.retired && !!t.drillDate && t.drillDate < today;

// Fills only the blanks: an action aimed at the weaker factor, and a first drill sooner for higher debt.
export function withPlan(t: DebtTask): DebtTask {
  if (!isComplete(t.scores)) return t;
  const days: Record<Band, number> = { "Act now": 30, Watch: 60, Accept: 90 };
  return {
    ...t,
    action: t.action || (t.scores.backup > t.scores.rust ? "Shadowing" : "Practice time"),
    drillDate: t.drillDate || daysFromNow(days[bandFor(debtScore(t.scores))]),
  };
}

// Highest debt first; unscored tasks last.
export const byDebt = (a: DebtTask, b: DebtTask): number => (scoreOf(b) ?? -1) - (scoreOf(a) ?? -1);

// A drill resets Rust only when the bar was met. Backup gap follows how many people met it.
export function applyDrill(
  t: DebtTask,
  d: { date: string; result: DrillResult; backup: Score; note: string; nextDate: string },
): DebtTask {
  if (!isComplete(t.scores)) return t;
  const scores: Scores = {
    criticality: t.scores.criticality,
    rust: d.result === "met" ? 1 : t.scores.rust,
    backup: d.result === "failed" ? 3 : d.backup,
  };
  const drill: Drill = {
    date: d.date, result: d.result, note: d.note.trim(),
    before: debtScore(t.scores), after: debtScore(scores),
    decision: d.result === "met" ? "Upskill" : "Refresh",
  };
  return { ...t, scores, estimated: false, drillDate: d.nextDate, drills: [...t.drills, drill] };
}

export function summarise(tasks: DebtTask[], today = isoDate(new Date())) {
  const active = tasks.filter((t) => !t.retired);
  const inBand = (b: Band) => active.filter((t) => bandOf(t) === b).length;
  const lastDecision = (d: Decision) => active.filter((t) => t.drills[t.drills.length - 1]?.decision === d).length;
  return {
    active: active.length,
    unscored: active.filter((t) => scoreOf(t) === null).length,
    actNow: inBand("Act now"),
    watch: inBand("Watch"),
    accept: inBand("Accept"),
    overdue: active.filter((t) => isOverdue(t, today)).length,
    actNowUncovered: active.filter((t) => bandOf(t) === "Act now" && (!t.owner.trim() || !t.drillDate)).length,
    refresh: lastDecision("Refresh"),
    upskill: lastDecision("Upskill"),
    reskill: tasks.length - active.length,
    top: active.filter((t) => scoreOf(t) !== null).sort(byDebt).slice(0, 5),
  };
}

// A drill with a missing score or decision can't be shown or exported, so it is dropped.
const isDrill = (d: Drill | null): boolean =>
  !!d && typeof d.date === "string" && d.date !== "" && DRILL_RESULTS.some((r) => r.id === d.result)
  && Number.isFinite(d.before) && Number.isFinite(d.after) && Object.keys(DECISION_TEXT).includes(d.decision);

// Saved data can be old, edited or damaged, so every field is checked on the way in.
export function parseTasks(raw: string | null): DebtTask[] | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return null;
    const str = (v: unknown) => (typeof v === "string" ? v : "");
    return data.filter((t) => t && typeof t === "object").map((t) => {
      const scores: Partial<Scores> = {};
      FACTOR_IDS.forEach((f) => { if (isScore(t.scores?.[f])) scores[f] = t.scores[f]; });
      return createTask({
        ...(str(t.id) ? { id: t.id } : {}),
        task: str(t.task), skill: str(t.skill), owner: str(t.owner), action: str(t.action), drillDate: str(t.drillDate),
        scores, sample: t.sample === true, estimated: t.estimated === true,
        drills: Array.isArray(t.drills) ? t.drills.filter(isDrill).map((d: Drill) => ({ ...d, note: str(d.note) })) : [],
        retired: t.retired && str(t.retired.date) ? { date: t.retired.date, reason: str(t.retired.reason) } : null,
      });
    });
  } catch {
    return null;
  }
}

export type Details = { team: string; preparedBy: string; reviewedBy: string; note: string };
export const NO_DETAILS: Details = { team: "", preparedBy: "", reviewedBy: "", note: "" };

export function parseDetails(raw: string | null): Details {
  try {
    const d = JSON.parse(raw || "{}") ?? {};
    const str = (v: unknown) => (typeof v === "string" ? v : "");
    return { team: str(d.team), preparedBy: str(d.preparedBy), reviewedBy: str(d.reviewedBy), note: str(d.note) };
  } catch {
    return NO_DETAILS;
  }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export type ExecSummary = { headline: string; why: string; decisions: string[]; training: string; confidence: "Low" | "Medium" | "High"; confidenceWhy: string };

// Written only from what is in the register. Null until something is scored.
export function executiveSummary(tasks: DebtTask[], today = isoDate(new Date())): ExecSummary | null {
  const s = summarise(tasks, today);
  const scored = tasks.filter((t) => !t.retired && isComplete(t.scores)).sort(byDebt);
  if (scored.length === 0) return null;
  const top = scored[0];
  const [crit, rust, backup] = FACTORS.map((f) => lower(f.anchors[(top.scores as Scores)[f.id]]));

  const headline = s.actNow > 0
    ? `${s.actNow} of ${plural(scored.length, "scored task", "scored tasks")} ${s.actNow === 1 ? "needs" : "need"} action this quarter.`
    : s.watch > 0
      ? `Nothing needs urgent action. ${plural(s.watch, "task needs", "tasks need")} more practice time.`
      : "Every scored task is at an acceptable level.";
  const why = `${nameOf(top)} carries the most debt, at ${scoreOf(top)} of 27. Impact if the skill is lost: ${crit}. Last done without AI: ${rust}. Who could step in: ${backup}.`;

  const decisions: string[] = [];
  for (const t of scored) {
    const urgent = bandOf(t) === "Act now";
    if (isOverdue(t, today)) decisions.push(`Run the overdue drill for ${nameOf(t)}, due ${t.drillDate}.`);
    if (!urgent) continue;
    if (!t.owner.trim()) decisions.push(`Name an owner for ${nameOf(t)}.`);
    if (!t.drillDate) decisions.push(`Book a drill for ${nameOf(t)}.`);
    if (t.owner.trim() && t.drillDate && !isOverdue(t, today)) {
      decisions.push(`Protect time for ${nameOf(t)}${t.action ? ` (${lower(t.action)})` : ""}. ${t.owner.trim()} to run a drill by ${t.drillDate}, or the sponsor accepts the risk in writing.`);
    }
  }
  if (s.unscored > 0) decisions.push(`Score the remaining ${plural(s.unscored, "task", "tasks")}.`);

  const drilled = scored.filter((t) => t.drills.length > 0).length;
  const estimated = scored.filter((t) => t.estimated).length;
  const share = drilled / scored.length;
  const moves = [s.refresh && `${s.refresh} to refresh`, s.upskill && `${s.upskill} to upskill`, s.reskill && `${s.reskill} retired, so people can reskill`].filter(Boolean);
  return {
    headline, why,
    decisions: decisions.slice(0, 5),
    training: moves.length ? `From the latest drills: ${moves.join(", ")}.` : "No drills logged yet, so there is no evidence to plan training from.",
    confidence: share >= 2 / 3 ? "High" : share >= 1 / 3 ? "Medium" : "Low",
    confidenceWhy: `${drilled} of ${plural(scored.length, "score is", "scores are")} backed by a drill${estimated ? `, and ${estimated === 1 ? "1 is still a starting estimate" : `${estimated} are still starting estimates`}` : ""}.`,
  };
}

export function summaryText(tasks: DebtTask[], d: Details): string {
  const e = executiveSummary(tasks);
  if (!e) return "";
  return [
    `Capability debt: executive summary${d.team.trim() ? `, ${d.team.trim()}` : ""} (${isoDate(new Date())})`,
    "", e.headline, e.why,
    ...(d.note.trim() ? ["", d.note.trim()] : []),
    ...(e.decisions.length ? ["", "Decisions needed", ...e.decisions.map((x, i) => `${i + 1}. ${x}`)] : []),
    "", `Training: ${e.training}`, `Confidence: ${e.confidence}. ${e.confidenceWhy}`,
    ...(tasks.some((t) => t.sample && !t.retired) ? ["Includes sample rows."] : []),
    ...(d.preparedBy.trim() ? [`Prepared by: ${d.preparedBy.trim()}`] : []),
    ...(d.reviewedBy.trim() ? [`Reviewed by: ${d.reviewedBy.trim()}`] : []),
  ].join("\n");
}

export function buildWorkbook(tasks: DebtTask[], details: Details = NO_DETAILS): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const add = (name: string, rows: (string | number | null)[][], widths: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name);
    return ws;
  };

  const text = summaryText(tasks, details);
  if (text) add("Executive summary", text.split("\n").map((line) => [line]), [130]);

  const sorted = [...tasks].sort((a, b) => Number(!!a.retired) - Number(!!b.retired) || byDebt(a, b));
  const register = add("Register", [
    ["Automated task", "Skill at risk", "Criticality (1-3)", "Rust (1-3)", "Backup gap (1-3)", "Debt score", "Band", "Paydown action", "Owner", "Next drill date", "Status", "Score basis"],
    ...sorted.map((t) => [
      nameOf(t) + (t.sample ? " (sample)" : ""), t.skill, t.scores.criticality ?? null, t.scores.rust ?? null, t.scores.backup ?? null,
      scoreOf(t), bandOf(t) ?? "", t.action, t.owner, t.retired ? "" : t.drillDate, t.retired ? "Retired" : "Active",
      scoreOf(t) === null ? "" : t.drills.length ? "Drill" : t.estimated ? "Starting estimate" : "Team judgement",
    ]),
  ], [32, 30, 16, 12, 16, 12, 12, 20, 24, 16, 10, 18]);
  // Live formulas, so the file keeps scoring after it leaves the site.
  sorted.forEach((t, i) => {
    const r = i + 2;
    register[`F${r}`] = { t: "n", v: scoreOf(t) ?? 0, f: `IF(COUNT(C${r}:E${r})<3,"",C${r}*D${r}*E${r})` };
    register[`G${r}`] = { t: "s", v: bandOf(t) ?? "", f: `IF(ISNUMBER(F${r}),IF(F${r}>=18,"Act now",IF(F${r}>=9,"Watch","Accept")),"")` };
    if (scoreOf(t) === null) register[`F${r}`] = { t: "s", v: "", f: register[`F${r}`].f };
  });

  add("Drill log", [
    ["Date", "Task", "Result", "Score before", "Score after", "Next move", "Notes"],
    ...tasks.flatMap((t) => [
      ...t.drills.map((d) => [d.date, nameOf(t), DRILL_RESULTS.find((r) => r.id === d.result)?.label ?? "", d.before, d.after, d.decision, d.note]),
      ...(t.retired ? [[t.retired.date, nameOf(t), "Skill retired", null, null, "Reskill", t.retired.reason]] : []),
    ]).sort((a, b) => String(b[0]).localeCompare(String(a[0]))),
  ], [12, 32, 30, 13, 12, 12, 50]);

  const s = summarise(tasks);
  add("Totals", [
    ["Capability Debt Register", null], ["Exported", isoDate(new Date())], [null, null],
    ["Active tasks", s.active], ["Act now (18+)", s.actNow], ["Watch (9-17)", s.watch], ["Accept (1-8)", s.accept], ["Not scored yet", s.unscored],
    ["Overdue drills", s.overdue], ["Act now without an owner or drill date", s.actNowUncovered], [null, null],
    ["Refresh", s.refresh], ["Upskill", s.upskill], ["Reskill (skills retired)", s.reskill], [null, null],
    ["A working framework, not a validated measure. Score the task, not the person.", null],
  ], [44, 14]);
  return wb;
}

export const exportRegister = (tasks: DebtTask[], details: Details): void =>
  XLSX.writeFile(buildWorkbook(tasks, details), `Capability-Debt-Register-${isoDate(new Date())}.xlsx`);
