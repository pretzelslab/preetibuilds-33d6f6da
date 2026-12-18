import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft, BookOpen, Download, ExternalLink, Headphones, Music, Search, Users } from "lucide-react";
import { useVisitLogger } from "@/hooks/useVisitLogger";

// Melodic Framework now lives in its own app (repo pretzelslab/melodic-framework,
// own Supabase project). This page is the portfolio showcase that links to it,
// like MedLog. The app itself is public, so this page is not gated.
const LIVE_URL = "https://melodic-framework.vercel.app";

const FEATURES = [
  { icon: Search,     title: "Song → raaga, with the source", desc: "Type a Hindi film song or classical piece. See which raaga it is in, and open \"Why this raaga?\" to see where that comes from." },
  { icon: Headphones, title: "Hear the raaga",                desc: "Play the scale up and down (aaroh / avroh) and its signature phrase over a drone, generated in the browser." },
  { icon: Music,      title: "Listen and compare",            desc: "Don't know the raaga? Narrow it down by ear, or type the notes you hear and get the closest raagas." },
  { icon: BookOpen,   title: "Related songs",                 desc: "More songs in the same raaga or from the same film, with film years from Wikidata." },
  { icon: Users,      title: "Grows with its listeners",      desc: "Listeners confirm the right video, add missing songs and help work out raagas. An admin approves every new song." },
  { icon: Download,   title: "Open and cited",                desc: "697 songs across 40 raagas, each naming its source. The whole song list is free to download (CC BY-SA)." },
];

export default function MelodicShowcase() {
  useVisitLogger("/melodic-framework");
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border/50 bg-background/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/#projects" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Projects
          </Link>
          <a href={LIVE_URL} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-600 hover:text-violet-700 transition-colors">
            Open Melodic <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-12">
        {/* Title */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-3xl">🎶</span>
            <h1 className="text-3xl font-bold">Melodic Framework</h1>
            <span className="text-xs font-mono px-2 py-0.5 rounded-full border bg-violet-500/10 text-violet-600 border-violet-500/20">Live · building</span>
          </div>
          <p className="text-muted-foreground text-base leading-relaxed max-w-xl">
            Find the raaga of a Hindi film song: why it's in that raaga, where that comes from, how the raaga
            sounds, and which other songs share it. Free, no sign-in.
          </p>
          <div className="flex flex-wrap gap-2 mt-4">
            {["React", "TypeScript", "Supabase", "YouTube API", "Claude API", "Web Audio"].map(t => (
              <span key={t} className="text-[11px] font-mono bg-muted/50 text-muted-foreground px-2.5 py-1 rounded">{t}</span>
            ))}
          </div>
        </motion.div>

        {/* Features */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mb-12">
          <p className="text-xs font-mono tracking-widest uppercase text-muted-foreground/50 mb-4">What it does</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex gap-3 p-4 rounded-xl border border-border/60 bg-card">
                <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 text-violet-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold mb-0.5">{title}</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* CTA */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="flex flex-wrap items-center gap-4">
          <a href={LIVE_URL} target="_blank" rel="noopener noreferrer" data-testid="melodic-open"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold transition-colors">
            Open Melodic <ExternalLink className="w-4 h-4" />
          </a>
          <a href={`${LIVE_URL}/#/about`} target="_blank" rel="noopener noreferrer" className="text-sm text-violet-600 hover:underline">
            How it works →
          </a>
        </motion.div>
      </div>
    </div>
  );
}
