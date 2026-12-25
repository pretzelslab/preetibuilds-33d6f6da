import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Copy, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ScoreRadar from "@/components/task-handover/ScoreRadar";
import {
  ANSWER_ORDER, CHECKS, EXAMPLE, MAX_SCORE, RESULT_TEXT, STEPS, STORAGE_KEY,
  assess, confidenceText, parseSaved, scoreCheck, summaryText,
  type Answer, type Answers, type Assessment, type CheckId, type Saved,
} from "@/lib/taskHandover";

const TEAL_BUTTON = "bg-teal-700 text-white hover:bg-teal-800 focus-visible:ring-teal-500";
const TEAL_TEXT = "text-teal-700 dark:text-teal-300";
const PANEL = "rounded-xl border border-border/50 bg-card/40 p-5 md:p-8";

const load = (): Saved => {
  try { return parseSaved(localStorage.getItem(STORAGE_KEY)); } catch { return parseSaved(null); }
};

// Five steps joined by a line. Shows progress during the questions and scores on the result.
function Strip({ answers, current, weakest }: { answers: Answers; current?: CheckId; weakest?: CheckId[] }) {
  return (
    <ol className="grid grid-cols-5" aria-label={weakest ? "Score for each check" : "Progress"}>
      {CHECKS.map((c, i) => {
        const score = scoreCheck(c, answers);
        const done = c.questions.every((q) => answers[q.id]);
        const low = weakest?.includes(c.id);
        const dot = low
          ? "border-amber-600 bg-amber-500/15 text-amber-800 dark:text-amber-300"
          : c.id === current || (weakest && score === MAX_SCORE)
            ? "border-teal-700 bg-teal-700 text-white"
            : done
              ? `border-teal-600 bg-teal-500/10 ${TEAL_TEXT}`
              : "border-border bg-background text-muted-foreground";
        return (
          <li key={c.id} aria-current={c.id === current ? "step" : undefined} className="relative flex flex-col items-center text-center">
            {i > 0 && <span aria-hidden="true" className="absolute right-1/2 top-5 h-px w-full bg-border" />}
            <span className="relative z-10 rounded-full bg-background">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full border text-sm font-semibold ${dot}`}>
                {weakest ? <><span aria-hidden="true">{score}/{MAX_SCORE}</span><span className="sr-only">{score} of {MAX_SCORE}</span></> : i + 1}
              </span>
            </span>
            <span className={`mt-2 text-xs sm:text-sm ${c.id === current || weakest ? "font-medium text-foreground" : "text-muted-foreground"}`}>{c.name}</span>
            {low && <span className="text-xs text-amber-800 dark:text-amber-300">Weakest</span>}
          </li>
        );
      })}
    </ol>
  );
}

// The summary itself, used for a real result and for the example. Headings start at level 2 or 3 to fit where it sits.
function Summary({ task, answers, a, level }: { task: string; answers: Answers; a: Assessment; level: 2 | 3 }) {
  const Title = level === 2 ? "h2" : "h3";
  const Sub = level === 2 ? "h3" : "h4";
  return (
    <>
      <p className="text-sm text-muted-foreground break-words">{task || "Your task"}</p>
      <Title tabIndex={-1} data-focus className="mt-1 text-3xl md:text-4xl font-bold outline-none">{a.result}</Title>
      <p className="mt-3 max-w-2xl leading-relaxed text-foreground">{RESULT_TEXT[a.result]}</p>

      <div className="my-8"><Strip answers={answers} weakest={a.weakest.map((c) => c.id)} /></div>

      <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
        <section>
          <Sub className="font-semibold">Confidence: {a.confidence}</Sub>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{confidenceText(a)}</p>
          {a.weakest.length > 0 && (
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              The weakest check sets the result, so a strong score elsewhere can't hide a gap in {a.weakest.map((c) => c.name).join(", ")}.
            </p>
          )}
          <div className="mt-5"><ScoreRadar a={a} /></div>
        </section>
        <section>
          <Sub className="font-semibold">Next steps</Sub>
          {a.gaps.length === 0 ? (
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">No gaps to close. Run this check again in three months, or sooner if the task, the agent or the reviewer changes.</p>
          ) : (
            <ol className="mt-2 space-y-4">
              {a.gaps.map(({ check, score }) => (
                <li key={check.id} className="border-l-2 border-teal-600 pl-4 text-sm leading-relaxed">
                  <span className="font-semibold">{check.name}</span> <span className="text-muted-foreground">({score} of {MAX_SCORE})</span>
                  <p className="text-muted-foreground">{check.next}</p>
                  {check.id === "resume" && (
                    <Link to="/capability-debt" className={`mt-1 inline-block underline underline-offset-4 ${TEAL_TEXT}`}>Track the skill in the Capability Debt Register</Link>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

    </>
  );
}

function ExampleResult() {
  const a = assess(EXAMPLE.answers);
  if (!a) return null;
  return (
    <section aria-labelledby="handover-example" className="mt-14">
      <h2 id="handover-example" className="text-xl font-semibold">Example result</h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">Made-up answers, to show the summary you'll get at the end.</p>
      <div className="rounded-xl border border-dashed border-border p-5 md:p-8">
        <Summary task={`Example: ${EXAMPLE.task}`} answers={EXAMPLE.answers} a={a} level={3} />
      </div>
    </section>
  );
}

function ResultView({ task, answers, a, onReview, onRestart }: { task: string; answers: Answers; a: Assessment; onReview: () => void; onRestart: () => void }) {
  const [message, setMessage] = useState("");
  return (
    <div className={PANEL}>
      <Summary task={task} answers={answers} a={a} level={2} />
      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border/50 pt-5">
        <Button type="button" className={TEAL_BUTTON} onClick={async () => {
          try { await navigator.clipboard.writeText(summaryText(task, a)); setMessage("Summary copied."); }
          catch { setMessage("Copying didn't work in this browser. Try printing the page instead."); }
        }}><Copy className="w-4 h-4" /> Copy summary</Button>
        <Button type="button" variant="outline" onClick={onReview}>Change answers</Button>
        <Button type="button" variant="ghost" onClick={onRestart}><RotateCcw className="w-4 h-4" /> Check another task</Button>
        <span role="status" className="text-sm text-muted-foreground">{message}</span>
      </div>
    </div>
  );
}

// step: -1 is the start screen, 0 to 9 are the questions, 10 is the result.
export default function HandoverCheck() {
  const [saved, setSaved] = useState<Saved>(load);
  const [step, setStep] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const { task, answers } = saved;
  const answered = STEPS.filter((s) => answers[s.question.id]).length;
  const result = assess(answers);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); } catch { /* private mode: the check still works, it just isn't saved */ }
  }, [saved]);

  // Move focus to the new screen's heading so keyboard and screen reader users follow along.
  useEffect(() => {
    if (!moved.current || !root.current) return;
    root.current.querySelector<HTMLElement>("[data-focus]")?.focus({ preventScroll: true });
    // If the panel's top is above the sticky header, bring it back into view.
    if (root.current.getBoundingClientRect().top < 72) root.current.scrollIntoView({ block: "start" });
  }, [step]);

  const go = (next: number) => { moved.current = true; setStep(next); };
  const restart = () => { setSaved({ task: "", answers: {} }); go(-1); };

  if (step === -1) {
    const firstOpen = STEPS.findIndex((s) => !answers[s.question.id]);
    return (
      <>
      <div ref={root} className={`scroll-mt-20 ${PANEL}`}>
        <form onSubmit={(e) => { e.preventDefault(); go(firstOpen === -1 ? STEPS.length : firstOpen); }}>
          <label htmlFor="handover-task" className="block text-lg font-semibold">Which task are you thinking of handing over?</label>
          <p id="handover-task-help" className="mt-1 text-sm text-muted-foreground">Pick one task, not a whole job. You can leave this blank.</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Input id="handover-task" data-focus aria-describedby="handover-task-help" className="h-11 sm:max-w-md focus-visible:ring-teal-500" maxLength={120} placeholder="e.g. Replying to refund requests" value={task} onChange={(e) => setSaved({ ...saved, task: e.target.value })} />
            <Button type="submit" className={`h-11 ${TEAL_BUTTON}`}>
              {answered === 0 ? "Start the check" : firstOpen === -1 ? "See your result" : `Continue (${answered} of ${STEPS.length} answered)`} <ArrowRight className="w-4 h-4" />
            </Button>
            {answered > 0 && <Button type="button" variant="ghost" className="h-11" onClick={restart}>Start again</Button>}
          </div>
        </form>
        <dl className="mt-8 grid gap-x-6 gap-y-4 border-t border-border/50 pt-6 sm:grid-cols-2 lg:grid-cols-5">
          {CHECKS.map((c) => (
            <div key={c.id}>
              <dt className={`text-sm font-semibold ${TEAL_TEXT}`}>{c.name}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{c.meaning}</dd>
            </div>
          ))}
        </dl>
      </div>
      <ExampleResult />
      </>
    );
  }

  if (step >= STEPS.length && result) {
    return <div ref={root} className="scroll-mt-20"><ResultView task={task.trim()} answers={answers} a={result} onReview={() => go(0)} onRestart={restart} /></div>;
  }

  const { check, question } = STEPS[Math.min(step, STEPS.length - 1)];
  const value = answers[question.id];
  const last = step === STEPS.length - 1;
  const pick = (answer: Answer) => setSaved({ ...saved, answers: { ...answers, [question.id]: answer } });

  return (
    <div ref={root} className={`scroll-mt-20 ${PANEL}`}>
      <Strip answers={answers} current={check.id} />
      <form key={question.id} className="mt-8 max-w-2xl" onSubmit={(e) => { e.preventDefault(); if (value) go(step + 1); }}>
        <p className="text-sm text-muted-foreground">Question {step + 1} of {STEPS.length}</p>
        <h2 id="handover-question" tabIndex={-1} data-focus className="mt-1 text-xl md:text-2xl font-semibold leading-snug outline-none">{question.ask}</h2>
        <p id="handover-help" className="mt-2 text-sm text-muted-foreground">{question.help}</p>
        <div role="radiogroup" aria-labelledby="handover-question" aria-describedby="handover-help" className="mt-5 space-y-2">
          {ANSWER_ORDER.map((id) => (
            <label key={id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-teal-500 ${value === id ? "border-teal-600 bg-teal-500/10 text-foreground" : "border-border/60 text-foreground hover:border-teal-600/60"}`}>
              <input type="radio" name={question.id} className="h-4 w-4 shrink-0 accent-teal-600" checked={value === id} onChange={() => pick(id)} />
              {question.options[id]}
            </label>
          ))}
        </div>
        <div className="mt-6 flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" onClick={() => go(step - 1)}><ArrowLeft className="w-4 h-4" /> Back</Button>
          <Button type="submit" disabled={!value} className={TEAL_BUTTON}>{last ? "See the result" : "Next"} <ArrowRight className="w-4 h-4" /></Button>
        </div>
      </form>
    </div>
  );
}
