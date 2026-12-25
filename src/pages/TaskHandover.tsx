import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRightLeft } from "lucide-react";
import { useVisitLogger } from "@/hooks/useVisitLogger";
import ToolHeader from "@/components/portfolio/ToolHeader";
import HandoverCheck from "@/components/task-handover/HandoverCheck";

const RULES = [
  { title: "Hand over", text: "All five checks score 4 of 4." },
  { title: "Trial with review", text: "The weakest check scores 2 or 3." },
  { title: "Keep with people", text: "The weakest check scores 0 or 1." },
];

export default function TaskHandover() {
  useVisitLogger("/task-handover");

  return (
    <div className="min-h-screen bg-background">
      <nav className="sticky top-0 z-50 border-b bg-background/90 backdrop-blur-md border-border/50">
        <div className="max-w-[1100px] mx-auto px-6 py-4">
          <Link to="/#governance" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Portfolio
          </Link>
        </div>
      </nav>

      <main className="max-w-[1100px] mx-auto px-6 py-8 md:py-10">
        <ToolHeader
          icon={ArrowRightLeft}
          category="AI Governance · Human oversight"
          title="Human-AI Task Handover Check"
          lead="Can you hand this task to an AI agent?"
          description="Ten questions about one task. You get a clear answer, the weakest point and what to fix first. No sign-up. Your answers stay in this browser."
          tags={["AI agents", "Human oversight", "Risk"]}
          stats={[
            { label: "Questions", value: "10, about one task" },
            { label: "Checks", value: "Describe, judge, contain, watch, resume" },
            { label: "What you get", value: "Result, score radar and next steps" },
          ]}
        />

        <section className="mt-8" aria-label="Human-AI Task Handover Check">
          <HandoverCheck />
        </section>

        <section className="mt-12">
          <h2 className="text-lg font-semibold mb-2">How the result works</h2>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
            Each answer scores 2, 1 or 0, so each check scores up to 4. The lowest check sets the result.
          </p>
          <dl className="mt-4 grid gap-3 md:grid-cols-3">
            {RULES.map((r) => (
              <div key={r.title} className="rounded-xl border border-border/50 bg-card/40 p-4">
                <dt className="text-sm font-semibold">{r.title}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{r.text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-muted-foreground leading-relaxed max-w-3xl">
            This is a working framework, not a validated measure. Where a mistake could harm someone or break a rule, get expert review as well.
          </p>
        </section>
      </main>
    </div>
  );
}
