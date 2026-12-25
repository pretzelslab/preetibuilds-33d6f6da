import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, Tooltip } from "recharts";
import { MAX_SCORE, type Assessment } from "@/lib/taskHandover";

const ACCENT = "hsl(var(--primary))";
const AMBER = "#d97706";

// Same radar form as the AI Readiness report. The scale is fixed at 0 to 4 so shapes can be compared between tasks.
export default function ScoreRadar({ a }: { a: Assessment }) {
  const weakest = new Set(a.weakest.map((c) => c.name));
  const data = a.scores.map((s) => ({ name: s.check.name, score: s.score }));
  return (
    <figure>
      <div role="img" aria-label={`Radar chart of scores out of ${MAX_SCORE}: ${data.map((d) => `${d.name} ${d.score}`).join(", ")}`}>
        <RadarChart width={270} height={230} data={data} outerRadius={84} cy="54%" margin={{ top: 16, right: 36, bottom: 8, left: 36 }}>
          <PolarGrid stroke="hsl(var(--muted-foreground))" strokeOpacity={0.35} />
          <PolarAngleAxis dataKey="name" tick={{ fontSize: 12, fill: "hsl(var(--foreground))" }} />
          <PolarRadiusAxis domain={[0, MAX_SCORE]} tickCount={MAX_SCORE + 1} tick={false} axisLine={false} />
          <Tooltip
            formatter={(v: number) => [`${v} of ${MAX_SCORE}`, "Score"]}
            itemStyle={{ color: "hsl(var(--foreground))" }}
            contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }}
          />
          <Radar
            dataKey="score" stroke={ACCENT} strokeWidth={2} fill={ACCENT} fillOpacity={0.2} isAnimationActive={false}
            dot={({ cx, cy, index }: { cx: number; cy: number; index: number }) => {
              const low = weakest.has(data[index].name);
              return <circle key={index} data-weakest={low} cx={cx} cy={cy} r={low ? 6 : 4} fill={low ? AMBER : ACCENT} stroke="hsl(var(--card))" strokeWidth={2} />;
            }}
          />
        </RadarChart>
      </div>
      <figcaption className="mt-1 max-w-[270px] text-xs leading-relaxed text-muted-foreground">
        The outer edge is {MAX_SCORE} of {MAX_SCORE}.{weakest.size > 0 && " Amber marks the weakest check."}
      </figcaption>
    </figure>
  );
}
