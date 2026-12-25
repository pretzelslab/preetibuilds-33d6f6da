import type { LucideIcon } from "lucide-react";

type Props = {
  icon: LucideIcon;
  category: string;
  title: string;
  lead: string;
  description: string;
  tags: string[];
  stats: { label: string; value: string }[];
};

// Page header shared by the open tools. Same pattern as the other project pages:
// category pill + Live badge, project name, short description, tag chips, three fact cards.
export default function ToolHeader({ icon: Icon, category, title, lead, description, tags, stats }: Props) {
  return (
    <header>
      <div className="flex items-center gap-3 mb-3 flex-wrap">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-300 text-xs font-medium">
          <Icon className="w-3 h-3" /> {category}
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20">Live</span>
      </div>
      <h1 className="text-3xl font-bold mb-2">{title}</h1>
      <p className="font-medium text-foreground">{lead}</p>
      <p className="mt-1 text-sm text-muted-foreground max-w-2xl leading-relaxed">{description}</p>
      <div className="flex flex-wrap gap-1.5 mt-3">
        {tags.map((t) => (
          <span key={t} className="text-[10px] font-mono text-slate-600 dark:text-blue-300/70 bg-slate-500/10 dark:bg-blue-500/10 border border-slate-400/25 dark:border-blue-400/20 px-2 py-0.5 rounded">{t}</span>
        ))}
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-border/50 bg-card/40 px-4 py-3">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">{s.value}</dd>
          </div>
        ))}
      </dl>
    </header>
  );
}
