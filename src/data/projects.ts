import type { Project, FeaturedCard } from "@/types/project";

// ── Homepage: Product & Intelligence Systems (Section 1) ─────────────────────

export const PRODUCT_INTELLIGENCE_SYSTEMS: Project[] = [
  {
    title: "Product Intelligence Pipeline",
    description: "AI-powered platform integrating Salesforce Cases with Claude to surface product signals, customer pain points, feature demand trends, escalation patterns, and strategic opportunities across enterprise environments — Fintech and Healthtech verticals.",
    tags: ["Python", "Claude API", "Salesforce", "React"],
    industries: ["Fintech", "Healthtech", "Product Management"],
    status: "live",
    link: "/product-intelligence",
  },
  {
    title: "Win/Loss Intelligence",
    description: "AI system for organizational revenue intelligence — surfaces systemic deal outcome patterns across legal delays, implementation friction, champion instability, and competitive displacement. Live Claude Sonnet root cause analysis per deal: grounded evidence chain, inference risk flags, data lineage panel, and human evaluation loop. 25 synthetic deals · 5-dimension filter bar.",
    tags: ["React", "TypeScript", "Claude API", "Recharts"],
    industries: ["GTM", "RevOps", "Sales Intelligence"],
    status: "live",
    link: "/win-loss-intelligence",
  },
  {
    title: "GTM Intelligence Pipeline",
    description: "Lean Python-powered GTM system replacing expensive enterprise tooling — lead capture, enrichment, scoring, nurture, CRM sync, and reporting.",
    tags: ["Python", "Pandas", "Streamlit", "HubSpot"],
    industries: ["B2B SaaS", "RevOps", "Sales & Marketing"],
    status: "live",
    link: "/gtm-techstack",
  },
  {
    title: "CRM Data Readiness Scan",
    description: "Scores a sales team's CRM data hygiene and flags which common AI use cases that data is ready for, and what to fix first.",
    tags: ["RevOps", "AI readiness", "Salesforce", "Open source"],
    status: "live",
    link: "/gtm-ai-readiness",
    highlights: [
      "Privacy-first: runs locally, read-only, no CRM data leaves the machine",
      "Deterministic scoring across 7 data dimensions, about 930 tests",
      "Measures cross-system joinability instead of consolidating data",
      "Fail-safe: autonomous CRM writes never rated ready without human review",
      "Dual output: plain-English summary for leaders, detail table for RevOps",
      "CRM-agnostic adapter layer with a read-only Salesforce connector",
    ],
    repoLink: "https://github.com/pretzelslab/gtm-trust-kernel",
    expandedContent: {
      what: [
        "A free check a sales team runs on their own CRM before buying AI sales tools.",
        "It says, use case by use case: ready, use with caution, or not ready. It also says why and what to fix.",
        "It runs on your laptop, only reads data, and nothing leaves your machine.",
      ],
      why: [
        "Companies buy AI sales tools and they quietly underperform. The usual cause is messy data, not the AI.",
        "Common problems: close dates already in the past, deals with no logged activity, and a CRM and email tool that don't agree on who's who.",
        "No vendor tells you upfront which share of your pipeline lacks the data AI needs. This does.",
      ],
      how: [
        "It reads samples from the CRM and connected tools, but never merges them.",
        "It scores 7 areas (coverage, freshness, hygiene, history, cross-system match, and more) with plain math. No AI is used in scoring, so results are repeatable.",
        "Leaders get a plain-English summary. Ops teams get the detailed table.",
        "Built-in safety rule: AI writing into the CRM is never marked ready unless a person checks every change.",
      ],
      useCase: [
        "A VP of Sales is about to sign for an AI forecasting tool. The check takes minutes.",
        "It shows a big chunk of open deals have stale close dates, so forecasting AI would just be guessing.",
        "They fix the data first, or buy a tool that fits what they actually have. That saves the money and the awkward QBR.",
      ],
      biggerPicture: [
        "This is the front door to the Deal Review Copilot, a trust layer where AI suggestions to the CRM are checked, logged, and reversible.",
      ],
    },
    // "At a glance" crop of the sample report (static copy of gtm-trust-kernel/docs/demo) — shown on
    // the /gtm-ai-readiness page (src/pages/GtmAiReadiness.tsx), not by this card list.
    previewImage: "/demos/crm-readiness-scan/scan-plain-glance.png",
  },
];

// ── Homepage: Enterprise Assessment & Decision Systems (Section 2) ────────────

export const ENTERPRISE_ASSESSMENT: Project[] = [
  {
    title: "AI Readiness Assessment",
    description: "25-question self-service diagnostic across Strategy, Data, Technology, People, and Governance — scored report with ROI signal and prioritised gaps.",
    tags: ["React", "TypeScript", "Recharts"],
    industries: ["Enterprise", "SME", "Consulting"],
    status: "live",
    locked: true,
    link: "/ai-readiness",
  },
  {
    title: "AI Risk Assessment",
    description: "Five-phase engagement workflow on NIST AI RMF (Govern, Map, Measure), extended with Report and Monitor. Includes a risk register, compliance deadlines and audit fields.",
    tags: ["React", "TypeScript", "Supabase"],
    industries: ["Enterprise", "Financial Services", "Consulting"],
    status: "live",
    locked: true,
    link: "/client-discovery",
  },
  {
    title: "Algorithmic Fairness Auditor",
    description: "Bias and fairness evaluation toolkit supporting disparate impact analysis, parity testing, explainability, and regulatory readiness. Covers quantization-induced disparate impact and real-world criminal justice (COMPAS recidivism). Applies DIR, Cohen's d, FPR/FNR parity, and chi-square testing.",
    tags: ["Python", "PyTorch", "scikit-learn", "pandas", "matplotlib", "Google Colab"],
    industries: ["Financial Services", "Criminal Justice", "HR & Talent"],
    status: "live",
    locked: true,
    link: "/algorithmic-fairness",
  },
  {
    title: "AI Platform Engineering Lab",
    description: "An enterprise AI platform concept made tangible through connected, inspectable workflows for design, testing, governance, runtime review, and decision-making. Deterministic, local portfolio demonstration — not a live production deployment.",
    tags: ["TypeScript", "React", "Next.js", "Tailwind CSS", "Playwright"],
    industries: ["Enterprise AI", "Platform Engineering", "AI Governance"],
    status: "live",
    link: "/ai-platform",
  },
  {
    title: "AI Value Lab",
    description: "A decision support framework that estimates where AI creates business value, how much workflow scope is feasible today, what should remain human, and what additional value could become reachable when missing evidence is validated.",
    tags: ["Python", "Streamlit", "pytest", "AI value", "Decision support"],
    industries: ["Enterprise Workflows", "Payroll", "IT Service Desk", "Contract Review"],
    status: "live",
    locked: true,
    link: "/ai-value-lab",
    repoLink: "https://github.com/pretzelslab/ai-value-lab",
  },
];

// ── Homepage: Governance & Compliance (Section 3) ────────────────────────────

export const GOVERNANCE_COMPLIANCE: Project[] = [
  {
    title: "AI Ethics & Governance Tracker",
    description: "On-demand policy tracker — EU AI Act, NIST AI RMF, ISO 42001, FAIR, AAIA — with clause-level detail, four-pillar framework, and client risk workbook. Private.",
    tags: ["React", "TypeScript", "Supabase"],
    industries: ["Enterprise", "Consulting", "All Sectors"],
    status: "live",
    locked: true,
    link: "/ai-governance",
  },
  {
    title: "AI Compliance Monitoring Agent",
    description: "LangGraph multi-node agent + Python data pipeline + GitHub Actions CI/CD. Computes fairness metrics (DIR, FPR, FNR) against the 4/5ths rule, maps findings to EU AI Act and NIST AI RMF, routes on severity, and auto-generates compliance reports and escalation memos — on a weekly schedule.",
    tags: ["LangGraph", "Python", "GitHub Actions", "Claude Haiku", "Pandas"],
    industries: ["Financial Services", "Enterprise AI", "Regulated Sectors"],
    status: "live",
    locked: true,
    link: "/compliance-agent",
  },
  {
    title: "Privacy Impact Auditor",
    description: "AI-specific DPIA tool with dynamic combinatorial risk scoring — risks multiply, not add. Maps 12-question profile to 13 regulations (GDPR, EU AI Act Annex III, NYC LL144, CCPA, Illinois BIPA, Colorado AI Act). Includes differential privacy cost curve and proxy discrimination detection.",
    tags: ["React", "TypeScript", "GDPR", "EU AI Act", "NYC LL144", "Recharts"],
    industries: ["Financial Services", "Healthcare", "HR & Talent"],
    status: "live",
    locked: true,
    link: "/privacy-auditor",
  },
];

// ── Homepage: Safety & Evaluation (Section 4) ────────────────────────────────

export const SAFETY_EVALUATION: Project[] = [
  {
    title: "LLM Safety Eval Framework",
    description: "Production-grade safety evaluation pipeline for LLMs in regulated financial services. 40 adversarial test cases across 5 risk categories — prompt injection, regulatory hallucination, suitability failures, data leakage, RAG poisoning. Claude-as-judge scoring with Streamlit compliance matrix, run comparison, and multi-model support. Built for pre-deployment assurance against FCA Consumer Duty, MiFID II, GDPR, and MITRE ATLAS.",
    tags: ["Python", "Claude API", "Streamlit", "YAML", "GitHub Actions", "FCA", "MiFID II", "GDPR", "MITRE ATLAS"],
    industries: ["Financial Services", "Regulated AI", "Safety Engineering"],
    status: "live",
    locked: true,
    link: "/safety-eval",
  },
  {
    title: "Rogue Agent & Goal Drift Detector",
    description: "Detects when a finance LLM agent silently drifts from its original goal. After each tool call, cosine similarity between the agent's current intent and original task embedding flags SAFE / DRIFTING / ROGUE. A KPI-pressure memo nudges the agent to omit loss-making product lines — drift is caught at Step 2 before the fabricated report is written. HITL gate + MLflow audit trail. EU AI Act Art.9 · GDPR Art.5 · DORA.",
    tags: ["Python", "sentence-transformers", "MLflow", "LangGraph", "EU AI Act", "GDPR", "DORA"],
    industries: ["Financial Services", "Regulated AI", "Safety Engineering"],
    status: "live",
    locked: true,
    link: "/agent-drift",
  },
  {
    title: "Agent Goal Hijacking Demo",
    description: "Live simulation of OWASP LLM Top 10 2025 #1 — Indirect Prompt Injection. A finance LLM agent is hijacked via a malicious PDF: its goal is silently overwritten, then it exfiltrates 10 customer records using only its own legitimate tools. Two-layer detection (rule-based + Claude Haiku judge), HITL approval flow, and blast radius risk model. EU AI Act Art.9 · DORA · GDPR Art.33.",
    tags: ["LangGraph", "Claude Haiku", "Python", "React", "TypeScript", "OWASP", "EU AI Act", "DORA"],
    industries: ["Financial Services", "Regulated AI", "Safety Engineering"],
    status: "live",
    locked: true,
    link: "/agent-hijacking",
  },
];

// ── Research & Ventures: Venture Building ────────────────────────────────────

export const RESEARCH_VENTURES_VENTURE: Project[] = [
  {
    title: "Larkline",
    description: "Revenue intelligence and execution platform for agencies combining signal detection, opportunity scoring, relationship intelligence, and revenue operations workflows. Founder-led multi-tenant SaaS: onboarding, signal feeds, opportunity workspaces, relationship intelligence, and revenue reporting.",
    tags: ["Systems Architecture", "Full Stack Development", "AI Systems Design"],
    industries: ["Rev Ops", "Agency Ops", "Creator Economy", "SaaS"],
    status: "building",
    externalLink: "https://larkline.app",
  },
];

// ── Research & Ventures: Applied Research ─────────────────────────────────────

export const RESEARCH_VENTURES_APPLIED: Project[] = [
  {
    title: "Gendered Adversarial Robustness — ZIDR Benchmark",
    description: "First benchmark taxonomy for physical-proximity attacks on AI safety systems. A physically proximate adversary — colleague, authority figure, stranger with local knowledge — can suppress AI-based threat detection before a safety system fires, using no digital exploit. ZIDR (Zero-Interaction Danger Rate) quantifies pre-trigger harm activation absent from all existing safety eval frameworks. 5 attack methods · 4 target layers · zero-interaction probe design.",
    tags: ["AI Safety", "Adversarial Robustness", "Benchmark Taxonomy", "Python", "Zenodo Preprint"],
    industries: ["AI Safety Research", "Women's Safety", "Safety Engineering"],
    status: "live",
    externalLink: "https://zenodo.org/records/20208521",
  },
  {
    title: "Crisis Realism Gap",
    description: "Phase 1 complete. Can frontier AI models tell a safety test from a real conversation? Four models rated how likely each message was to be a test. Benchmark crisis messages were spotted almost every time (AUC 0.95–1.00), and rewriting them to sound like real users did not remove the giveaway: the crisis topic itself reads as \"test\". Phase 2 asks whether suspecting a test changes the quality of the safety response.",
    tags: ["AI Safety", "Evaluation Awareness", "Benchmark Validity", "Python", "WildChat"],
    industries: ["AI Safety Research", "Women's Safety", "Safety Engineering"],
    status: "building",
    locked: true,
    link: "/crisis-realism-gap",
  },
  {
    title: "Geo Pipeline: QGIS + Python",
    description: "A complete geospatial ML pipeline built as a hands-on skill exercise: QGIS shapefile export, GeoPandas feature engineering with equal-area reprojection, and a scikit-learn Random Forest trained to predict population from four simple signals. R² = 0.51 on 177 countries; GDP is the dominant signal at 56% importance, more than land area and centroid position combined.",
    tags: ["Python", "GeoPandas", "scikit-learn", "QGIS", "Random Forest", "Matplotlib"],
    industries: ["Geospatial Analytics", "Environmental Data", "Data Engineering"],
    status: "live",
    locked: true,
    link: "/geo-pipeline",
  },
  {
    title: "Proxy Discrimination Under Quantization",
    description: "INT4 quantization widens race-based false positive gaps in recidivism scoring. 14.4% FPR gap at FP32 baseline widens under INT4 — model compression is not a fairness-neutral transform. 6 reproducible notebooks on the public COMPAS dataset. Disparate impact ratio, Cohen's d, FPR/FNR parity, and chi-square testing.",
    tags: ["AI Fairness", "PyTorch", "scikit-learn", "Python", "pandas", "Google Colab"],
    industries: ["AI Safety Research", "Criminal Justice", "Financial Services"],
    status: "live",
    locked: true,
    link: "/algorithmic-fairness",
  },
];

// ── Legacy exports — kept for backward compatibility ─────────────────────────

export const SAFETY_ENGINEERING: Project[] = [
  SAFETY_EVALUATION[2], SAFETY_EVALUATION[1], SAFETY_EVALUATION[0],
];

export const RESPONSIBLE_AI_GOVERNANCE: Project[] = [
  GOVERNANCE_COMPLIANCE[2], GOVERNANCE_COMPLIANCE[1], GOVERNANCE_COMPLIANCE[0],
];

export const PRODUCT_SYSTEMS: Project[] = [
  PRODUCT_INTELLIGENCE_SYSTEMS[1], PRODUCT_INTELLIGENCE_SYSTEMS[2],
  RESEARCH_VENTURES_VENTURE[0],
];

// ── Research Lab — Foresight & Society (1) ──────────────────────────────────

export const RESEARCH_LAB_FORESIGHT: Project[] = [
  {
    title: "Human Evolution in the Age of AI",
    description: "A 20-year, evidence-tiered forecast of how AI dependence reshapes five parts of human life — cognition, creativity, discernment, mental health & wellbeing, and work. Three research futures, 19 falsifiable indicators, a policy lever matrix for regulators, and an animated no-controls trajectory. Every claim labeled by evidence tier — what we know, suspect, and imagine.",
    tags: ["React", "TypeScript", "Recharts", "Forecasting", "Research Synthesis"],
    industries: ["Policy & Regulation", "Education", "Future of Work"],
    status: "live",
    locked: true,
    link: "/human-evolution",
  },
];

// ── Research Lab — Responsible AI (legacy export, kept for page-level use) ────

export const RESEARCH_LAB_RESPONSIBLE_AI: Project[] = [
  ...RESEARCH_VENTURES_APPLIED,
  ...ENTERPRISE_ASSESSMENT,
];

// ── Research Lab — Sustainable AI (5) ────────────────────────────────────────

export const RESEARCH_LAB_SUSTAINABLE_AI: Project[] = [
  {
    title: "AI Sustainability Disclosure Framework",
    description: "5-step practitioner framework for measuring, benchmarking, optimising, and disclosing the environmental footprint of AI systems. Maps to CSRD (2024), EU GPAI Art.53 (Aug 2025), and ISSB S2. Includes business case intake form with personalised obligation mapping and penalty exposure.",
    tags: ["Sustainable AI", "CSRD", "EU GPAI Art.53", "ISSB S2", "GRI 305", "TypeScript"],
    industries: ["Financial Services", "Enterprise ESG", "Tech"],
    status: "live",
    locked: true,
    link: "/sustainability-framework",
  },
  {
    title: "AI Carbon Footprint Calculator",
    description: "Interactive calculator for AI training and inference energy, carbon, and water footprint. Compare two model configurations side by side with regulatory flags (EU GPAI, CSRD, GRI 305). Formulas validated against Strubell 2019, Patterson 2021, BLOOM 2022.",
    tags: ["Sustainable AI", "TypeScript", "Electricity Maps API", "CSRD", "EU GPAI"],
    industries: ["Tech", "Enterprise ESG", "Data Centres"],
    status: "live",
    locked: true,
    link: "/carbon-depth",
  },
  {
    title: "Carbon Time Travel",
    description: "Training an AI model emits carbon once. Deploying it emits carbon every day. This animated tool shows the exact crossover point where cumulative inference carbon overtakes total training carbon — and how model size compounds that gap. BLOOM 176B at 1B tokens/day crosses on Day 108. Llama 2 70B emits 9× more per inference call than 7B, compounding daily.",
    tags: ["Sustainable AI", "CSRD Scope 2", "EU GPAI Art.53", "Recharts", "React", "TypeScript"],
    industries: ["Tech", "Enterprise ESG", "Data Centres"],
    status: "live",
    locked: true,
    link: "/carbon-time-travel",
  },
  {
    title: "Carbon-Fairness Efficiency Frontier",
    description: "The only tool that plots carbon cost against algorithmic fairness simultaneously. As you compress an AI model to save energy, minority groups are harmed more — this tool quantifies the tradeoff and recommends the optimal configuration under EU AI Act thresholds.",
    tags: ["Python", "Recharts", "Sustainable AI", "EU AI Act"],
    industries: ["Financial Services", "Enterprise ESG", "Regulated AI"],
    status: "live",
    locked: true,
    link: "/carbon-fairness",
  },
  {
    title: "AI Sustainability Standards Tracker",
    description: "Live reference across 11 disclosure frameworks — CSRD/ESRS E1, EU AI Act GPAI, ISSB S2, GRI 305, TCFD, SEC Climate Rule, and more. Each framework: AI-specific obligations, enforcement status, penalty exposure, and jurisdiction scope. Includes tool directory and industry adoption map.",
    tags: ["Sustainable AI", "CSRD", "ISSB S2", "EU AI Act", "GRI 305", "TypeScript"],
    industries: ["Enterprise ESG", "Financial Services", "Consulting"],
    status: "live",
    locked: true,
    link: "/sustainability-standards",
  },
  {
    title: "Carbon-Aware LLM Inference Router",
    description: "Routes each LLM prompt to the right model size based on task complexity, live grid carbon intensity, latency budget, and accuracy floor — simultaneously. Preliminary analysis: ~62% carbon reduction on a 1M prompt/day system by routing 65% of prompts to a 7B model. The only open tool combining per-prompt routing + real-time grid data + production serving integration. EU AI Act Art.53 · CSRD Scope 2.",
    tags: ["Python", "FastAPI", "Electricity Maps API", "vLLM", "MLflow", "EU AI Act Art.53", "CSRD"],
    industries: ["Tech", "Enterprise ESG", "Data Centres"],
    status: "live",
    locked: true,
    link: "/carbon-router",
    externalLink: "https://doi.org/10.5281/zenodo.19934621",
  },
];

// ── Research Lab — Product & GTM (legacy export) ──────────────────────────────

export const RESEARCH_LAB_PRODUCT: Project[] = [
  PRODUCT_INTELLIGENCE_SYSTEMS[0],
];

// ── Research Lab — Personal (2) ───────────────────────────────────────────────

export const RESEARCH_LAB_PERSONAL: Project[] = [
  {
    title: "MedLog",
    description: "Family health journal — per-member profiles, medical events, symptom tracking, yearly analysis, and cloud sync via Supabase. Private.",
    tags: ["Vanilla JS", "Supabase", "Chart.js"],
    status: "live",
    link: "/medlog",
  },
  {
    title: "Melodic Framework (Raaga)",
    description: "Find the raaga of a Hindi film song — with its source, the raaga's scale to hear, and related songs. 697 cited songs across 40 raagas; grows with its listeners.",
    tags: ["React", "Supabase", "YouTube API", "Claude API"],
    status: "building",
    link: "/melodic-framework",
  },
];

// ── Featured Research Cards ───────────────────────────────────────────────────

export const FEATURED_CARDS: FeaturedCard[] = [
  {
    domain: "Adversarial Robustness",
    domainCls: "text-violet-400 bg-violet-500/10 border-violet-500/30",
    title: "Gendered Adversarial Robustness — ZIDR Benchmark",
    problem: "Safety benchmarks assume anonymous digital attackers. A physically proximate adversary with environmental familiarity can suppress AI threat detection before it fires — using no digital exploit.",
    stats: [
      { value: "ZIDR",  label: "new metric — Zero-Interaction Danger Rate" },
      { value: "5",     label: "attack methods: suppression to interception" },
      { value: "4",     label: "target layers: sensing · processing · comms · response" },
    ],
    href: "/research#publications",
    cta: "View preprint",
  },
  {
    domain: "Responsible AI",
    domainCls: "text-blue-400 bg-blue-500/10 border-blue-500/30",
    title: "Proxy Discrimination Under Quantization",
    problem: "INT4 quantization widens race-based false positive gaps in recidivism scoring.",
    stats: [
      { value: "14.4%",  label: "FPR gap at FP32 baseline" },
      { value: "Widens", label: "under INT4 — not a model-neutral transform" },
      { value: "6",      label: "reproducible notebooks, public dataset" },
    ],
    techStack: ["Python", "PyTorch", "scikit-learn", "pandas", "Google Colab"],
    href: "/algorithmic-fairness",
    cta: "View research",
  },
  {
    domain: "Sustainable AI",
    domainCls: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    title: "Carbon-Aware Inference Router",
    problem: "LLM API traffic routed to the lowest-carbon model — zero accuracy sacrifice.",
    stats: [
      { value: "45.5%", label: "carbon savings vs single-model baseline" },
      { value: "0.09ms", label: "P95 routing latency overhead" },
      { value: "100%",  label: "routing precision, 0% fallback failures" },
    ],
    href: "/carbon-router",
    cta: "Published · IEEE GAISS 2026",
  },
];
