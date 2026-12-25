import { Link } from "react-router-dom";
import { ArrowLeft, Download, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useVisitLogger } from "@/hooks/useVisitLogger";
import ToolHeader from "@/components/portfolio/ToolHeader";
import RegisterTool from "@/components/capability-debt/RegisterTool";

// Excel export of the Capability Debt Register. Replace this file whenever the register changes.
const REGISTER_FILE = "/downloads/capability-debt-register.xlsx";

const DECISIONS = [
  { title: "Refresh", when: "The skill is needed but rusty", text: "Practise it on real or past cases until the team meets the bar." },
  { title: "Upskill", when: "The skill is solid", text: "Teach people to challenge the AI's output, not just use it." },
  { title: "Reskill", when: "The skill is no longer needed", text: "Record why, retire it on purpose and move people into new work." },
];

const OWNERS = [
  { role: "Owns the debt", who: "The leader who gains the time automation saves" },
  { role: "Scores the task", who: "The team lead" },
  { role: "Checks the scores", who: "AI governance or operational risk" },
];

const SOURCES = [
  {
    label: "Budzyń et al., 2025: detection without AI fell from 28.4% to 22.4% after regular AI use",
    href: "https://www.eurekalert.org/news-releases/1094223",
  },
  {
    label: "Pedersen, Mori et al., 2026: no loss of skill found after a period of AI use",
    href: "https://doi.org/10.1055/a-2858-7084",
  },
  {
    label: "BCG, 2026: half of 70 leaders surveyed already see de-skilling",
    href: "https://www.bcg.com/publications/2026/when-everyone-uses-ai-companies-risk-critical-skills",
  },
];

const CARD = "rounded-xl border border-border/50 bg-card/40 p-4";

const DownloadButton = () => (
  <Button asChild variant="outline">
    <a href={REGISTER_FILE} download="Capability-Debt-Register.xlsx">
      <Download className="w-4 h-4" /> Download the Excel version
    </a>
  </Button>
);

export default function CapabilityDebt() {
  useVisitLogger("/capability-debt");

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
          icon={Layers}
          category="AI Governance · Human oversight"
          title="Capability Debt Register"
          lead="AI took the task. Who kept the skill?"
          description="When a task is automated, the work still gets done, so nobody notices that fewer people can do it, check it or teach it. This register makes that gap visible and helps a team decide which skills to keep."
          tags={["Human oversight", "Upskilling", "Excel"]}
          stats={[
            { label: "Steps", value: "List, score, pay down, drill, report" },
            { label: "What gets scored", value: "Criticality, rust and backup" },
            { label: "What you get", value: "Executive summary and Excel export" },
          ]}
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <DownloadButton />
          <span className="text-xs text-muted-foreground">Free to use and adapt, with no sign-up. Example rows are illustrative.</span>
        </div>

        <section id="register" className="mt-8 scroll-mt-20">
          <h2 className="sr-only">Build your register</h2>
          <RegisterTool />
        </section>

        <section className="mt-12">
          <h2 className="text-lg font-semibold mb-1">Use the drill to decide what comes next</h2>
          <p className="text-sm text-muted-foreground mb-4">Training plans often start with a course list. This starts with evidence from the team's own work.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {DECISIONS.map((d) => (
              <div key={d.title} className={CARD}>
                <p className="text-xs text-muted-foreground">{d.when}</p>
                <p className="mt-1 text-base font-semibold text-foreground">{d.title}</p>
                <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{d.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-lg font-semibold mb-4">Who owns it?</h2>
          <dl className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {OWNERS.map((o) => (
              <div key={o.role} className={CARD}>
                <dt className="text-sm font-semibold text-foreground">{o.role}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{o.who}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-12">
          <h2 className="text-lg font-semibold mb-2">What the evidence says</h2>
          <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
            It is mixed. Two colonoscopy studies reached different results, and executive surveys report opinion rather than measured skill.
            This is a working framework, not a validated measure, so adjust the bands to your own risk.
          </p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {SOURCES.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-muted-foreground underline underline-offset-4 hover:text-foreground transition-colors">{s.label}</a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
