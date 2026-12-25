import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, Copy, Download, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BANDS, FACTORS, type Band, type Score } from "@/lib/capabilityDebt";
import { SECTORS, TEMPLATES } from "@/lib/capabilityDebtTemplates";
import {
  ACTIONS, DECISION_TEXT, DETAILS_KEY, DRILL_RESULTS, STORAGE_KEY,
  applyDrill, bandOf, byDebt, createTask, daysFromNow, executiveSummary, exportRegister, isOverdue, isoDate, nameOf, parseDetails, parseTasks,
  sampleTasks, scoreOf, summarise, summaryText, withPlan,
  type DebtTask, type Decision, type Details, type DrillResult,
} from "@/lib/capabilityDebtRegister";

const BAND_CLASSES: Record<Band, string> = {
  Accept: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  Watch: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30",
  "Act now": "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/30",
};
const CARD = "rounded-xl border border-border/50 bg-card/40 p-4";
const FIELD = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL = "block text-xs font-medium text-muted-foreground mb-1";
const HINTS: Record<string, string> = {
  list: "Every task AI now does, and the skill behind it. Start from a common task to fill in the rest.",
  score: "Three questions per task. Higher means more risk.",
  paydown: "Highest debt first. Suggested actions and dates are filled in; change what doesn't fit.",
  drill: "One hour, past cases, no AI. The result tells you whether to refresh, upskill or reskill.",
  report: "A summary for your sponsor, written from the register.",
};
const SCORES: Score[] = [1, 2, 3];
const TABS = [["list", "List"], ["score", "Score"], ["paydown", "Pay down"], ["drill", "Drill"], ["report", "Report"]] as const;
type TabId = (typeof TABS)[number][0];

const Badge = ({ t }: { t: DebtTask }) => {
  const band = bandOf(t);
  return (
    <span className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${band && !t.retired ? BAND_CLASSES[band] : "border-border text-muted-foreground"} ${t.estimated ? "border-dashed" : ""}`} title={t.estimated ? "Starting estimate, not confirmed yet" : undefined}>
      {t.retired ? "Retired" : band ? `${scoreOf(t)} · ${band}${t.estimated ? " (est.)" : ""}` : "Not scored"}
    </span>
  );
};

// Radio cards used for scores and drill answers.
function Choices<T extends string | number>({ legend, hint, name, options, value, onChange }: {
  legend: string; hint?: string; name: string; options: { id: T; label: string }[]; value: T | null | undefined; onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm mb-2">
        <span className="font-semibold text-foreground">{legend}</span>
        {hint && <span className="text-muted-foreground"> {hint}</span>}
      </legend>
      <div className={`grid grid-cols-1 gap-2 ${options.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
        {options.map((o) => (
          <label
            key={o.id}
            className={`cursor-pointer rounded-lg border p-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-ring ${
              value === o.id ? "border-primary bg-primary/10 text-foreground" : "border-border/60 text-muted-foreground hover:border-border"
            }`}
          >
            <input type="radio" className="sr-only" name={name} checked={value === o.id} onChange={() => onChange(o.id)} />
            {typeof o.id === "number" && <span className="font-mono font-semibold mr-2">{o.id}</span>}
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const Empty = ({ children, action }: { children: ReactNode; action: ReactNode }) => (
  <div className={`${CARD} text-sm text-muted-foreground`}>
    <p>{children}</p>
    <div className="mt-3">{action}</div>
  </div>
);

type Update = (id: string, change: Partial<DebtTask>) => void;

// ── 1. List ───────────────────────────────────────────────────────────────────
const TEXT_FIELDS = [
  { key: "task", label: "Task AI now does", placeholder: "e.g. Invoice matching", span: "col-span-6" },
  { key: "skill", label: "Skill behind it", placeholder: "e.g. Spotting a wrong charge", span: "col-span-3" },
  { key: "owner", label: "Owner", placeholder: "e.g. Finance team lead", span: "col-span-3" },
] as const;
const SHORT: Record<string, string> = { criticality: "Critical", rust: "Rust", backup: "Backup" };
// One line per task on a wide screen; a compact block on a phone.
const ROW = "grid grid-cols-6 gap-2 items-end lg:items-center lg:grid-cols-[1.3fr_1.4fr_1.1fr_72px_72px_72px_150px_40px]";
const CELL = "lg:col-span-1";

function ListTab({ tasks, update, add, remove }: { tasks: DebtTask[]; update: Update; add: (t: DebtTask) => void; remove: (id: string) => void }) {
  const blank = { task: "", skill: "", owner: "" };
  const [draft, setDraft] = useState(blank);
  const [pick, setPick] = useState("");
  const template = TEMPLATES.find((x) => x.task === pick);
  const preview = template && withPlan(createTask({ ...template, estimated: true }));

  return (
    <div className="space-y-4">
      <form
        className={CARD}
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.task.trim()) return;
          const fields = { task: draft.task.trim(), skill: draft.skill.trim(), owner: draft.owner.trim() };
          add(preview ? { ...preview, ...fields } : createTask(fields));
          setDraft(blank);
          setPick("");
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1.2fr_1.2fr_1fr_auto] gap-3 items-end">
          <label>
            <span className={LABEL}>Start from a common task</span>
            <select
              className={FIELD}
              value={pick}
              onChange={(e) => {
                const next = TEMPLATES.find((x) => x.task === e.target.value);
                setPick(e.target.value);
                setDraft(next ? { task: next.task, skill: next.skill, owner: next.owner } : blank);
              }}
            >
              <option value="">Blank: I'll type my own</option>
              {SECTORS.map((sector) => (
                <optgroup key={sector} label={sector}>
                  {TEMPLATES.filter((x) => x.sector === sector).map((x) => <option key={x.task}>{x.task}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          {TEXT_FIELDS.map((f) => (
            <label key={f.key}>
              <span className={LABEL}>{f.label}</span>
              <Input value={draft[f.key]} placeholder={f.placeholder} maxLength={120} required={f.key === "task"} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />
            </label>
          ))}
          <Button type="submit"><Plus className="w-4 h-4" /> Add task</Button>
        </div>
        {preview && (
          <p className="mt-3 text-sm text-muted-foreground">
            Also fills in: score {scoreOf(preview)} ({bandOf(preview)}), {preview.action.toLowerCase()}, first drill {preview.drillDate}. The score is an estimate for you to confirm.
          </p>
        )}
      </form>

      {tasks.length === 0 ? <p className="text-sm text-muted-foreground">No tasks yet. Add your first one above.</p> : (
        <div className="rounded-xl border border-border/50 bg-card/40">
          <div aria-hidden="true" className={`${ROW} hidden lg:grid border-b border-border/50 px-3 py-2 text-xs font-medium text-muted-foreground`}>
            {TEXT_FIELDS.map((f) => <span key={f.key}>{f.label}</span>)}
            {FACTORS.map((f) => <span key={f.id}>{SHORT[f.id]}</span>)}
            <span>Debt</span><span />
          </div>
          <ul className="divide-y divide-border/50">
            {tasks.map((t) => (
              <li key={t.id} className="px-3 py-3 lg:py-1.5">
                <div className={ROW}>
                  {TEXT_FIELDS.map((f) => (
                    <label key={f.key} className={`${f.span} ${CELL}`}>
                      <span className={`${LABEL} lg:sr-only`}>{f.label}</span>
                      <Input className="lg:h-9" value={t[f.key]} title={t[f.key]} maxLength={120} onChange={(e) => update(t.id, { [f.key]: e.target.value })} />
                    </label>
                  ))}
                  {FACTORS.map((f) => (
                    <label key={f.id} className={`col-span-2 ${CELL}`}>
                      <span className={`${LABEL} lg:sr-only`}>{f.name}</span>
                      <select
                        className={`${FIELD} lg:h-9`}
                        value={t.scores[f.id] ?? ""}
                        title={t.scores[f.id] ? f.anchors[t.scores[f.id]!] : f.ask}
                        onChange={(e) => update(t.id, { scores: { ...t.scores, [f.id]: Number(e.target.value) as Score } })}
                      >
                        {!t.scores[f.id] && <option value="">–</option>}
                        {SCORES.map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </label>
                  ))}
                  <div className={`col-span-5 ${CELL}`}><Badge t={t} /></div>
                  <Button type="button" variant="ghost" size="icon" className="justify-self-end" aria-label={`Remove ${nameOf(t)}`} onClick={() => remove(t.id)}><Trash2 className="w-4 h-4" /></Button>
                </div>
                {t.retired && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    Retired {t.retired.date}{t.retired.reason && `: ${t.retired.reason}`}{" "}
                    <button type="button" className="underline underline-offset-4 hover:text-foreground" onClick={() => update(t.id, { retired: null })}>Bring it back</button>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Critical, Rust and Backup run from 1 (low risk) to 3 (high risk). The Score tab explains each number. "est." means nobody has confirmed the score yet.</p>
    </div>
  );
}

// ── 2. Score ──────────────────────────────────────────────────────────────────
function ScoreTab({ tasks, update, selectedId, select }: { tasks: DebtTask[]; update: Update; selectedId: string | null; select: (id: string) => void }) {
  const t = tasks.find((x) => x.id === selectedId) ?? tasks.find((x) => scoreOf(x) === null) ?? tasks[0];
  const score = scoreOf(t);
  const band = bandOf(t);
  const left = FACTORS.filter((f) => !t.scores[f.id]).length;

  return (
    <div>
      <div role="group" aria-label="Choose a task to score" className="flex flex-wrap gap-2 mb-5">
        {tasks.map((x) => (
          <Button key={x.id} type="button" size="sm" variant={x.id === t.id ? "default" : "outline"} aria-pressed={x.id === t.id} onClick={() => select(x.id)} className="h-auto py-2 whitespace-normal text-left">
            {nameOf(x)}{scoreOf(x) === null && " (to score)"}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5 items-start">
        <div className="space-y-5">
          {FACTORS.map((f) => (
            <Choices
              key={f.id} name={`score-${f.id}`} legend={`${f.name}:`} hint={f.ask} value={t.scores[f.id]}
              options={SCORES.map((n) => ({ id: n, label: f.anchors[n] }))}
              onChange={(n) => { select(t.id); update(t.id, { scores: { ...t.scores, [f.id]: n } }); }}
            />
          ))}
        </div>
        <div className={`rounded-xl border p-5 lg:sticky lg:top-20 ${band ? BAND_CLASSES[band] : "border-border text-muted-foreground"}`}>
          <div role="status">
            <p className="text-xs">Debt score: {nameOf(t)}</p>
            {score === null || !band ? (
              <p className="mt-2 text-sm">{left === 1 ? "Answer 1 more question to see the score." : `Answer ${left} more questions to see the score.`}</p>
            ) : (
              <>
                <p className="mt-1 text-4xl font-bold">{score}<span className="text-base font-normal"> of 27</span></p>
                <p className="mt-1 text-lg font-semibold">{band}</p>
                <p className="mt-2 text-sm text-foreground">{BANDS[band].todo}</p>
              </>
            )}
          </div>
          {t.estimated && (
            <div className="mt-3 text-sm text-foreground">
              <p>This is a starting estimate.</p>
              <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => { select(t.id); update(t.id, { estimated: false }); }}><Check className="w-4 h-4" /> It fits our team</Button>
            </div>
          )}
          {band && (
            <dl className="mt-4 space-y-2 text-sm text-muted-foreground">
              <div><dt className="inline font-semibold text-foreground">Review: </dt><dd className="inline">{BANDS[band].review}</dd></div>
              <div><dt className="inline font-semibold text-foreground">Who can accept it: </dt><dd className="inline">{BANDS[band].signOff}</dd></div>
            </dl>
          )}
        </div>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Bands: {(Object.keys(BANDS) as Band[]).map((b) => `${b} ${BANDS[b].range}`).join(", ")}. Score the task, not the person.
      </p>
    </div>
  );
}

// ── 3. Pay down ───────────────────────────────────────────────────────────────
function PaydownTab({ tasks, update }: { tasks: DebtTask[]; update: Update }) {
  return (
    <ul className="divide-y divide-border/50 rounded-xl border border-border/50 bg-card/40">
      {[...tasks].sort(byDebt).map((t) => (
        <li key={t.id} className="p-3">
          <div className="grid grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_170px] gap-3 items-end">
            <div className="col-span-2 lg:col-span-1 flex items-start justify-between gap-3 self-center">
              <div>
                <p className="text-sm font-semibold text-foreground">{nameOf(t)}</p>
                {t.skill && <p className="text-xs text-muted-foreground">{t.skill}</p>}
              </div>
              <Badge t={t} />
            </div>
            <label>
              <span className={LABEL}>Action</span>
              <select className={FIELD} value={t.action} onChange={(e) => update(t.id, { action: e.target.value })}>
                <option value="">Choose an action</option>
                {ACTIONS.map((a) => <option key={a.name}>{a.name}</option>)}
              </select>
            </label>
            <label>
              <span className={LABEL}>Owner</span>
              <Input value={t.owner} maxLength={120} onChange={(e) => update(t.id, { owner: e.target.value })} />
            </label>
            <label className="col-span-2 sm:col-span-1">
              <span className={LABEL}>Next drill date</span>
              <input type="date" className={FIELD} value={t.drillDate} onChange={(e) => update(t.id, { drillDate: e.target.value })} />
            </label>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {isOverdue(t) && <span className="font-medium text-red-700 dark:text-red-400">This drill is overdue. </span>}
            {ACTIONS.find((a) => a.name === t.action)?.looksLike}
          </p>
        </li>
      ))}
    </ul>
  );
}

// ── 4. Drill ──────────────────────────────────────────────────────────────────
const BACKUP = FACTORS.find((f) => f.id === "backup")!;

function DrillTab({ tasks, allTasks, replace }: { tasks: DebtTask[]; allTasks: DebtTask[]; replace: (t: DebtTask) => void }) {
  const ordered = [...tasks].sort((a, b) => (a.drillDate || "9999").localeCompare(b.drillDate || "9999"));
  const [taskId, setTaskId] = useState(ordered[0]?.id ?? "");
  const [needed, setNeeded] = useState<"yes" | "no" | null>(null);
  const [result, setResult] = useState<DrillResult | null>(null);
  const [backup, setBackup] = useState<Score | null>(null);
  const [date, setDate] = useState(isoDate(new Date()));
  const [nextDate, setNextDate] = useState("");
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState<{ name: string; decision: Decision; before?: number; after?: number; next: string } | null>(null);
  const t = ordered.find((x) => x.id === taskId) ?? ordered[0];
  // Repeat within a month if the bar was missed; otherwise stay on the quarterly rhythm.
  const next = nextDate || daysFromNow(result && result !== "met" ? 28 : 90);
  const ready = !!t && (needed === "no" || (needed === "yes" && !!date && !!result && (result === "failed" || !!backup)));

  const reset = () => { setNeeded(null); setResult(null); setBackup(null); setNextDate(""); setNote(""); };
  const save = () => {
    if (!ready || !t) return;
    if (needed === "no") {
      replace({ ...t, retired: { date: isoDate(new Date()), reason: note.trim() } });
      setOutcome({ name: nameOf(t), decision: "Reskill", next: "It no longer counts in your totals. You can bring it back from the List tab." });
    } else if (result) {
      const after = applyDrill(t, { date, result, backup: backup ?? 3, note, nextDate: next });
      const d = after.drills[after.drills.length - 1];
      replace(after);
      setOutcome({ name: nameOf(t), decision: d.decision, before: d.before, after: d.after, next: DRILL_RESULTS.find((r) => r.id === result)!.next });
    }
    reset();
  };

  const log = allTasks.flatMap((x) => x.drills.map((d) => ({ ...d, name: nameOf(x) }))).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground max-w-3xl">
        Use two or more people, and agree what good enough looks like first. For safety, money or legal work, never switch AI off on live cases without approval and supervision.
      </p>

      {outcome && (
        <div role="status" className="rounded-xl border border-primary/40 bg-primary/10 p-5">
          <p className="text-sm text-muted-foreground">{outcome.name}</p>
          <p className="mt-1 text-2xl font-bold text-foreground">{outcome.decision}</p>
          <p className="mt-1 text-sm text-foreground">{DECISION_TEXT[outcome.decision]}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {outcome.before !== undefined && `Debt score: ${outcome.before} before, ${outcome.after} now. `}{outcome.next}
          </p>
        </div>
      )}

      {t && (
        <form className={`${CARD} space-y-5`} onSubmit={(e) => { e.preventDefault(); save(); }}>
          <label className="block">
            <span className={LABEL}>Task</span>
            <select className={FIELD} value={t.id} onChange={(e) => { setTaskId(e.target.value); reset(); setOutcome(null); }}>
              {ordered.map((x) => <option key={x.id} value={x.id}>{nameOf(x)}{x.drillDate ? ` (drill due ${x.drillDate})` : ""}</option>)}
            </select>
          </label>
          <Choices<"yes" | "no"> legend="Does the team still need this skill?" name="needed" value={needed} onChange={setNeeded} options={[{ id: "yes", label: "Yes, we still rely on it" }, { id: "no", label: "No, it can be retired" }]} />
          {needed === "yes" && (
            <>
              <Choices<DrillResult> legend="How did the drill go?" name="result" value={result} onChange={setResult} options={DRILL_RESULTS} />
              {result && result !== "failed" && (
                <Choices<Score> legend="How many people met the bar?" name="met" value={backup} onChange={setBackup} options={SCORES.map((n) => ({ id: n, label: BACKUP.anchors[n] }))} />
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label><span className={LABEL}>Drill done on</span><input type="date" required className={FIELD} value={date} max={isoDate(new Date())} onChange={(e) => setDate(e.target.value)} /></label>
                <label><span className={LABEL}>Next drill</span><input type="date" className={FIELD} value={next} onChange={(e) => setNextDate(e.target.value)} /></label>
              </div>
            </>
          )}
          {needed && (
            <label className="block">
              <span className={LABEL}>{needed === "no" ? "Why is it no longer needed?" : "Notes (optional)"}</span>
              <Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
            </label>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={!ready}>{needed === "no" ? "Retire this skill" : "Save drill result"}</Button>
            {!ready && <span className="text-xs text-muted-foreground">Answer the questions above to save.</span>}
          </div>
        </form>
      )}

      {log.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-2">Drill log</h3>
          <ul className="space-y-2">
            {log.map((d, i) => (
              <li key={i} className={`${CARD} text-sm text-muted-foreground`}>
                <span className="font-semibold text-foreground">{d.name}</span>, {d.date}. {DRILL_RESULTS.find((r) => r.id === d.result)?.label}. Score {d.before} to {d.after}. Next move: {d.decision}.{d.note && ` ${d.note}`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── 5. Report ─────────────────────────────────────────────────────────────────
function ReportTab({ tasks, details, setDetails }: { tasks: DebtTask[]; details: Details; setDetails: (d: Details) => void }) {
  const s = summarise(tasks);
  const e = executiveSummary(tasks);
  const [message, setMessage] = useState<string | null>(null);
  const stats: [string, number, string?][] = [
    ["Active tasks", s.active], ["Act now", s.actNow, "text-red-700 dark:text-red-400"], ["Watch", s.watch, "text-amber-700 dark:text-amber-400"],
    ["Accept", s.accept, "text-emerald-700 dark:text-emerald-400"], ["Overdue drills", s.overdue],
  ];
  if (!e) return <p className="text-sm text-muted-foreground">Score at least one task to get an executive summary.</p>;

  const field = (key: "team" | "preparedBy" | "reviewedBy", label: string, placeholder: string) => (
    <label key={key}>
      <span className={LABEL}>{label}</span>
      <Input value={details[key]} placeholder={placeholder} maxLength={120} onChange={(ev) => setDetails({ ...details, [key]: ev.target.value })} />
    </label>
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {field("team", "Team or organization", "e.g. Claims operations")}
        {field("preparedBy", "Prepared by", "Name or role")}
        {field("reviewedBy", "Reviewed by", "Name or role")}
      </div>

      <section aria-label="Executive summary" className="rounded-xl border border-border bg-card p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">Executive summary{details.team.trim() && `, ${details.team.trim()}`}, {isoDate(new Date())}</p>
            <h3 className="mt-1 text-xl font-bold leading-snug text-foreground">{e.headline}</h3>
          </div>
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-foreground">Confidence: {e.confidence}</span>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">{e.why}</p>

        <dl className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-x-4 gap-y-3 border-y border-border/50 py-3">
          {stats.map(([label, n, tone]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className={`text-xl font-bold ${tone ?? "text-foreground"}`}>{n}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-6">
          <div>
            <h4 className="text-sm font-semibold text-foreground">Decisions needed</h4>
            {e.decisions.length ? (
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-foreground">
                {e.decisions.map((d, i) => <li key={i}>{d}</li>)}
              </ol>
            ) : <p className="mt-2 text-sm text-muted-foreground">None right now. Rescore next quarter.</p>}
          </div>
          <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <div><h4 className="font-semibold text-foreground">Training</h4><p>{e.training}</p></div>
            <div><h4 className="font-semibold text-foreground">How sure are we?</h4><p>{e.confidenceWhy}{tasks.some((t) => t.sample && !t.retired) && " Sample rows are included."}</p></div>
          </div>
        </div>

        <label className="mt-4 block">
          <span className={LABEL}>Your note to the sponsor (optional, added to the copy and the export)</span>
          <textarea
            className={`${FIELD} h-auto min-h-[72px] py-2`} rows={2} maxLength={1000} value={details.note}
            onChange={(ev) => setDetails({ ...details, note: ev.target.value })}
          />
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={() => { try { exportRegister(tasks, details); setMessage(null); } catch { setMessage("The export didn't work. Your entries are still saved. Try again, or use a different browser."); } }}>
          <Download className="w-4 h-4" /> Export your register (Excel)
        </Button>
        <Button type="button" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(summaryText(tasks, details)); setMessage("Summary copied."); } catch { setMessage("Copying didn't work in this browser. The Excel export includes the summary."); } }}>
          <Copy className="w-4 h-4" /> Copy summary
        </Button>
        {message && <span role="status" className="text-sm text-muted-foreground">{message}</span>}
      </div>
    </div>
  );
}

// ── Tool ──────────────────────────────────────────────────────────────────────
const load = (): DebtTask[] => {
  try { return parseTasks(localStorage.getItem(STORAGE_KEY)) ?? sampleTasks(); } catch { return sampleTasks(); }
};

export default function RegisterTool() {
  const [tasks, setTasks] = useState<DebtTask[]>(load);
  const [tab, setTab] = useState<TabId>("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ label: string; tasks: DebtTask[] } | null>(null);
  const [saved, setSaved] = useState(true);
  const [details, setDetails] = useState<Details>(() => { try { return parseDetails(localStorage.getItem(DETAILS_KEY)); } catch { return parseDetails(null); } });

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); setSaved(true); } catch { setSaved(false); }
  }, [tasks]);
  useEffect(() => {
    try { localStorage.setItem(DETAILS_KEY, JSON.stringify(details)); } catch { setSaved(false); }
  }, [details]);

  const active = useMemo(() => tasks.filter((t) => !t.retired), [tasks]);
  const scored = active.filter((t) => scoreOf(t) !== null);
  // Any edit other than an undo makes the old snapshot stale, so it is dropped.
  const change = (f: (ts: DebtTask[]) => DebtTask[]) => { setUndo(null); setTasks(f); };
  // A renamed sample row is the visitor's own work, so "Clear the sample rows" must not take it.
  const update: Update = (id, c) => change((ts) => ts.map((t) => {
    if (t.id !== id) return t;
    const next = { ...t, ...c, sample: t.sample && !("task" in c) };
    // Rescoring confirms the estimate, and a first complete score brings a suggested plan with it.
    if (!("scores" in c)) return next;
    return scoreOf(t) === null ? withPlan({ ...next, estimated: false }) : { ...next, estimated: false };
  }));
  const removeAll = (label: string, keep: (t: DebtTask) => boolean) => { setUndo({ label, tasks }); setTasks(tasks.filter(keep)); };
  const goList = <Button type="button" variant="outline" onClick={() => setTab("list")}>Go to List</Button>;
  const goScore = <Button type="button" variant="outline" onClick={() => setTab("score")}>Go to Score</Button>;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <span role={saved ? undefined : "alert"}>
          {saved ? "Saved in this browser only. Your entries are never sent to this site." : "This browser is blocking saving. Export to Excel before you close the page."}
        </span>
        {tasks.some((t) => t.sample) && (
          <Button type="button" size="sm" variant="outline" onClick={() => removeAll("Sample rows cleared.", (t) => !t.sample)}>Clear the sample rows</Button>
        )}
      </div>
      {undo && (
        <p role="status" className={`${CARD} mb-4 flex items-center justify-between gap-3 text-sm text-muted-foreground`}>
          {undo.label}
          <Button type="button" size="sm" variant="outline" onClick={() => { setTasks(undo.tasks); setUndo(null); }}>Undo</Button>
        </p>
      )}

      <Tabs value={tab} onValueChange={(v) => setTab(v as TabId)}>
        <TabsList className="grid h-auto w-full grid-cols-5">
          {TABS.map(([id, label], i) => (
            <TabsTrigger key={id} value={id} className="px-1 py-2 text-xs sm:text-sm"><span className="hidden sm:inline">{i + 1}.&nbsp;</span>{label}</TabsTrigger>
          ))}
        </TabsList>
        <div className="mt-4">
          <p className="mb-4 text-sm text-muted-foreground">{HINTS[tab]}</p>
          <TabsContent value="list">
            <ListTab tasks={tasks} update={update} add={(t) => change((ts) => [t, ...ts])}
              remove={(id) => removeAll(`Removed ${nameOf(tasks.find((t) => t.id === id)!)}.`, (t) => t.id !== id)} />
          </TabsContent>
          <TabsContent value="score">
            {active.length ? <ScoreTab tasks={active} update={update} selectedId={selectedId} select={setSelectedId} /> : <Empty action={goList}>Add a task first, then score it here.</Empty>}
          </TabsContent>
          <TabsContent value="paydown">
            {active.length ? <PaydownTab tasks={active} update={update} /> : <Empty action={goList}>Add a task first, then plan its practice here.</Empty>}
          </TabsContent>
          <TabsContent value="drill">
            {scored.length === 0 && <Empty action={active.length ? goScore : goList}>Score a task first, so the drill has something to update.</Empty>}
            <DrillTab tasks={scored} allTasks={tasks} replace={(t) => change((ts) => ts.map((x) => (x.id === t.id ? t : x)))} />
          </TabsContent>
          <TabsContent value="report"><ReportTab tasks={tasks} details={details} setDetails={setDetails} /></TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
