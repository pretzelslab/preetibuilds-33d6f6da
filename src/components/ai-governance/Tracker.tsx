import { useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import { POLICY_DIGESTS, type CriticalPoint, type Misconception } from "./digests";
import { IMPLEMENTATION_GUIDES } from "./guides";
import { markOwnerExcluded } from "@/lib/ownerExclusion";
import { retractPendingVisit } from "@/hooks/useVisitLogger";
import { verifyMasterCode } from "@/lib/masterCode";
import { TRACKER_UNGATED } from "@/data/homeConfig";

// ─── PREVIEW MODE ─────────────────────────────────────────────────────────────
// Automatically enabled on Lovable's hosted URL (*.lovable.app).
// Disables right-click, text selection, exports, and blurs deep content.
// Can also be forced via VITE_PREVIEW_MODE=true env var on any host.
const PREVIEW_MODE =
  (typeof window !== "undefined" && window.location.hostname.endsWith("lovable.app")) ||
  import.meta.env.VITE_PREVIEW_MODE === "true";

// ─── HIGHLIGHT HELPER ────────────────────────────────────────────────────────
function HL({ text, q }: { text: string; q: string }) {
  if (!q.trim() || !text) return <>{text}</>;
  const ql = q.toLowerCase();
  const parts: { str: string; match: boolean }[] = [];
  let remaining = text;
  let lower = remaining.toLowerCase();
  let idx = lower.indexOf(ql);
  while (idx !== -1) {
    if (idx > 0) parts.push({ str: remaining.slice(0, idx), match: false });
    parts.push({ str: remaining.slice(idx, idx + q.length), match: true });
    remaining = remaining.slice(idx + q.length);
    lower = remaining.toLowerCase();
    idx = lower.indexOf(ql);
  }
  if (remaining) parts.push({ str: remaining, match: false });
  return (
    <>
      {parts.map((p, i) =>
        p.match
          ? <mark key={i} style={{ background: "#fef08a", color: "#713f12", borderRadius: 2, padding: "0 1px", fontWeight: 700 }}>{p.str}</mark>
          : <span key={i}>{p.str}</span>
      )}
    </>
  );
}


// ─── TOOLTIP ─────────────────────────────────────────────────────────────────
function Tip({ text, children, width = 240 }: { text: string; children: React.ReactNode; width?: number }) {
  const [show, setShow] = useState(false);
  return (
    <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}
      onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      {show && (
        <span style={{
          position: "absolute", bottom: "calc(100% + 8px)", left: "50%",
          transform: "translateX(-50%)", background: "#0f172a", color: "#e2e8f0",
          padding: "9px 13px", borderRadius: 8, fontSize: 11, lineHeight: 1.65,
          width, zIndex: 9999, boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
          pointerEvents: "none", whiteSpace: "normal",
        }}>
          {text}
          <span style={{ position: "absolute", top: "100%", left: "50%", transform: "translateX(-50%)", borderWidth: 5, borderStyle: "solid", borderColor: "#0f172a transparent transparent transparent" }} />
        </span>
      )}
    </span>
  );
}

// ─── FOUR PILLARS ─────────────────────────────────────────────────────────────
const PILLARS = [
  {
    id: "governance",
    label: "Governance",
    emoji: "🏛",
    color: { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8", badge: "#dbeafe", dot: "#3b82f6" },
    definition: "The structures, roles, processes, and accountability mechanisms that organisations put in place to oversee AI systems throughout their lifecycle — from design through decommissioning.",
    whyItMatters: "Without governance, no one is accountable when AI causes harm. Governance converts ethical intent into operational practice.",
    keyPrinciples: [
      "Clear ownership: a named AI risk owner at executive level",
      "Board-level AI policy reviewed and approved annually",
      "AI inventory — every system catalogued with risk classification",
      "Oversight committees with diverse representation",
      "Audit trails for all consequential AI decisions",
      "Escalation paths from operational teams to leadership",
    ],
    workToBeDone: [
      "Establish AI governance committee with cross-functional membership",
      "Draft and approve an organisational AI policy",
      "Build and maintain an AI system register",
      "Define roles: AI Product Owner, AI Risk Officer, Ethics Reviewer",
      "Run quarterly AI governance reviews at management level",
    ],
    relatedUpdates: "EU AI Act high-risk duties, including assigned human oversight, apply from December 2027 (Annex III) and August 2028 (Annex I). ISO 42001 certifiable governance frameworks now available from accredited bodies. NIST AI RMF Govern function updated with sector-specific profiles (2024).",
    interdependencies: [
      { pillar: "Ethics", how: "Ethics policies are defined within governance frameworks and enforced through governance accountability structures." },
      { pillar: "Privacy", how: "Data governance — a subset of AI governance — determines how personal data used in AI is controlled and protected." },
      { pillar: "Risk & Compliance", how: "Governance structures own the risk management programme and are accountable for regulatory compliance." },
    ],
  },
  {
    id: "ethics",
    label: "Ethics",
    emoji: "⚖",
    color: { bg: "#fdf4ff", border: "#e9d5ff", text: "#7e22ce", badge: "#f3e8ff", dot: "#a855f7" },
    definition: "The principles and practices that ensure AI systems treat people fairly, operate transparently, and respect human dignity — including freedom from bias, discrimination, and manipulation.",
    whyItMatters: "AI systems trained on historical data inherit historical prejudices. Without active ethics practices, AI amplifies discrimination at scale.",
    keyPrinciples: [
      "Fairness: equal treatment and equal outcomes across demographic groups",
      "Non-discrimination: no adverse decisions based on protected characteristics",
      "Transparency: explainable decisions that affected individuals can understand",
      "Human dignity: AI must not manipulate, deceive, or demean",
      "Accountability: humans remain responsible for AI decisions",
      "Inclusivity: diverse teams building AI surfaces blind spots early",
    ],
    workToBeDone: [
      "Conduct bias audits for all high-risk AI systems before deployment",
      "Implement fairness metrics (demographic parity, equalised odds, calibration)",
      "Disaggregate all model performance reports by gender, ethnicity, age",
      "Establish ethics review board with authority to halt deployments",
      "Build feedback channels for affected individuals to report harm",
      "Train all AI teams on fairness, bias, and ethical design",
    ],
    relatedUpdates: "EU AI Act Article 10 mandates bias examination in training data for high-risk systems. NIST AI RMF MEASURE function updated with fairness metric guidance (2024). AAIA Certified AI Auditor exam now includes intersectional bias testing methodology.",
    interdependencies: [
      { pillar: "Governance", how: "Ethics standards are set and enforced through governance structures. Without governance accountability, ethics principles remain aspirational." },
      { pillar: "Privacy", how: "Using sensitive demographic data (gender, race) to detect bias creates tension with privacy minimisation — requires careful balancing." },
      { pillar: "Risk & Compliance", how: "Ethical failures (bias, discrimination) directly create regulatory risk under EU AI Act, GDPR, and equality law." },
    ],
  },
  {
    id: "privacy",
    label: "Privacy",
    emoji: "🔒",
    color: { bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d", badge: "#dcfce7", dot: "#22c55e" },
    definition: "The rights of individuals to control how their personal data is collected, used, and processed by AI systems — including training data, inference inputs, and AI-generated outputs about individuals.",
    whyItMatters: "AI systems consume vast amounts of personal data. Inadequate privacy controls in AI create GDPR exposure, erode trust, and enable surveillance at scale.",
    keyPrinciples: [
      "Data minimisation: use only the personal data strictly necessary",
      "Purpose limitation: data collected for one purpose not reused for AI without consent",
      "Individual rights: right to explanation, correction, and deletion of AI decisions",
      "Consent: clear lawful basis for processing personal data in AI training",
      "Privacy by design: privacy controls built into AI architecture from the start",
      "Training data governance: audit and document all personal data in training sets",
    ],
    workToBeDone: [
      "Conduct Data Protection Impact Assessments (DPIAs) for all AI systems using personal data",
      "Audit training datasets for personal data and establish retention and deletion schedules",
      "Build explainability mechanisms that satisfy individual right-to-explanation requests",
      "Map data flows from collection through training, inference, and output storage",
      "Establish process for handling AI-related Subject Access Requests",
      "Implement differential privacy or anonymisation for sensitive training data",
    ],
    relatedUpdates: "EU AI Act aligns with GDPR on training data governance (Article 10). NIST CSF 2.0 includes AI training data classified as sensitive assets requiring encryption. ICO (UK) published AI and data protection guidance 2024 with specific DPIA templates for AI systems.",
    interdependencies: [
      { pillar: "Ethics", how: "Collecting gender/demographic data for bias detection conflicts with data minimisation — organisations must justify collection under both ethics and privacy law." },
      { pillar: "Governance", how: "Data governance policies (retention, access, consent) are set and enforced through the AI governance framework." },
      { pillar: "Risk & Compliance", how: "Privacy breaches in AI systems trigger GDPR fines (up to 4% global turnover) — privacy failures are a primary AI risk category." },
    ],
  },
  {
    id: "risk",
    label: "Risk & Compliance",
    emoji: "📋",
    color: { bg: "#fff7ed", border: "#fed7aa", text: "#c2410c", badge: "#ffedd5", dot: "#f97316" },
    definition: "The systematic identification, measurement, treatment, and monitoring of AI-related risks — and the ongoing work of demonstrating compliance with applicable regulations, standards, and frameworks.",
    whyItMatters: "AI creates new risk categories (model failure, adversarial attack, bias at scale) that traditional risk frameworks were not designed to address. Regulatory penalties are now material.",
    keyPrinciples: [
      "Risk quantification: measure AI risks in financial terms, not just ordinal ratings",
      "Regulatory horizon scanning: track new AI laws and standards as they emerge",
      "Continuous monitoring: AI risk is dynamic and changes as models and data drift",
      "Incident response: defined playbooks for AI failures, bias events, and breaches",
      "Third-party risk: AI vendors and model providers assessed as supply chain risk",
      "Audit readiness: maintain evidence of compliance at all times, not just at audit time",
    ],
    workToBeDone: [
      "Build an AI risk register covering all in-scope AI systems",
      "Implement FAIR-AI quantitative risk model for material AI systems",
      "Map all in-scope AI to applicable regulations (EU AI Act, GDPR, sector-specific)",
      "Establish AI compliance calendar aligned to EU AI Act phase-in dates",
      "Conduct annual third-party AI vendor risk assessments",
      "Maintain audit evidence repository with version-controlled documentation",
    ],
    relatedUpdates: "EU AI Act fines up to €35M / 7% global turnover active from August 2025. NIST AI RMF Playbook updated with financial services and healthcare risk profiles (2024). FAIR-AI taxonomy published October 2023 with ML-specific risk scenarios. ISO 42001 certification now available — first certifications issued Q1 2024.",
    interdependencies: [
      { pillar: "Governance", how: "Risk management is owned and resourced through the governance framework. Risk appetite is set at board level within governance structures." },
      { pillar: "Ethics", how: "Ethical failures (bias, discrimination) generate regulatory and reputational risk — ethics and risk are measured together in the EU AI Act risk classification." },
      { pillar: "Privacy", how: "Privacy breaches are a core AI risk category. GDPR fines and ICO enforcement actions are quantified as risk events in the AI risk register." },
    ],
  },
];

// ─── PILLAR TAGGING PER POLICY ───────────────────────────────────────────────
// For each policy: which pillars it addresses, strength (Primary/Secondary), and key impact
const POLICY_PILLAR_MAP = {
  "eu-ai-act": [
    { pillar: "governance", strength: "Primary", impact: "Mandatory governance structures for high-risk AI: responsible persons, conformity assessments, EU AI database registration, human oversight requirements." },
    { pillar: "ethics", strength: "Primary", impact: "Prohibits discriminatory AI uses. Mandates bias examination in training data. Requires fundamental rights impact assessments. Bans manipulation of vulnerable groups." },
    { pillar: "privacy", strength: "Primary", impact: "Training data governance (Article 10) aligns with GDPR. Restricts biometric data use. Prohibits real-time biometric surveillance in public spaces." },
    { pillar: "risk", strength: "Primary", impact: "Risk-based classification (Unacceptable/High/Limited/Minimal). Fines up to €35M / 7% turnover. Phased compliance deadlines 2025–2027." },
  ],
  "nist-ai-rmf": [
    { pillar: "governance", strength: "Primary", impact: "GOVERN function establishes organisational policies, accountability, culture, and oversight structures for AI risk management." },
    { pillar: "ethics", strength: "Primary", impact: "MEASURE function includes fairness metrics and bias measurement. MAP function requires identifying vulnerable populations and ethical risks." },
    { pillar: "privacy", strength: "Secondary", impact: "Privacy included as a trustworthiness characteristic. MANAGE function addresses privacy risk treatment." },
    { pillar: "risk", strength: "Primary", impact: "Core purpose of the framework. MAP, MEASURE, MANAGE functions provide end-to-end risk management process. Incident response playbooks required." },
  ],
  "nist-csf": [
    { pillar: "governance", strength: "Primary", impact: "New GOVERN function (v2.0) establishes cybersecurity — and by extension AI security — governance at organisational level." },
    { pillar: "ethics", strength: "Secondary", impact: "Anomaly detection controls include monitoring for adversarial inputs designed to trigger discriminatory outputs." },
    { pillar: "privacy", strength: "Primary", impact: "DATA SECURITY controls explicitly cover AI training datasets. Gender and sensitive demographic data classified as requiring enhanced controls." },
    { pillar: "risk", strength: "Primary", impact: "IDENTIFY and GOVERN functions drive AI supply chain risk management. Recovery planning includes AI model rollback and fairness re-evaluation." },
  ],
  "iso-42001": [
    { pillar: "governance", strength: "Primary", impact: "Certifiable AI Management System standard. Clause 5 (Leadership) and Clause 4 (Context) establish board-level AI governance requirements. Analogous to ISO 27001." },
    { pillar: "ethics", strength: "Primary", impact: "Clause 8 (Operations) mandates impact assessment covering bias, fairness, and societal harm before deployment. Continual improvement cycle for ethics outcomes." },
    { pillar: "privacy", strength: "Secondary", impact: "Data governance requirements in Clause 8 address training data quality and responsible data use. Companion standard ISO 42002 covers AI risk including privacy." },
    { pillar: "risk", strength: "Primary", impact: "Clause 6 (Planning) mandates AI risk assessment across full lifecycle. Internal audit (Clause 9) verifies risk management effectiveness. Corrective action for nonconformities." },
  ],
  "fair": [
    { pillar: "governance", strength: "Secondary", impact: "FAIR risk reporting provides board-level AI risk metrics in financial terms. Governance committees use FAIR output to set risk appetite." },
    { pillar: "ethics", strength: "Secondary", impact: "Bias-related regulatory fines and discrimination litigation modelled as FAIR loss events. Ethics control effectiveness measured quantitatively." },
    { pillar: "privacy", strength: "Secondary", impact: "GDPR fines and privacy breach costs quantified as Secondary Loss Magnitude in FAIR model. Privacy control effectiveness measured by risk reduction." },
    { pillar: "risk", strength: "Primary", impact: "Core purpose: quantify AI risk in financial terms via Monte Carlo simulation. FAIR-AI taxonomy maps ML-specific threats (poisoning, inversion, prompt injection) to loss events." },
  ],
  "aaia": [
    { pillar: "governance", strength: "Primary", impact: "Domain 1 (Audit Charter) and Domain 6 (Governance Audit) evaluate AI governance effectiveness. Diversity of governance committee assessed as quality indicator." },
    { pillar: "ethics", strength: "Primary", impact: "Domain 3 (Bias Audit) is the most comprehensive structured bias testing methodology available. Gender as mandatory protected characteristic. Intersectional analysis required." },
    { pillar: "privacy", strength: "Secondary", impact: "Domain 5 (Data Quality Audit) reviews training data for personal data and gender representation. Privacy of training data subjects assessed." },
    { pillar: "risk", strength: "Primary", impact: "Risk-based audit planning (Domain 2) prioritises highest-risk AI systems. Domain 7 (Reporting) tracks findings to closure. Critical findings require immediate management response." },
  ],
};

// ─── POLICY DATA ─────────────────────────────────────────────────────────────
const POLICIES = [
  {
    id: "eu-ai-act",
    name: "EU AI Act",
    geography: "Europe",
    type: "Regulation",
    countries: ["Austria","Belgium","Bulgaria","Croatia","Cyprus","Czech Republic","Denmark","Estonia","Finland","France","Germany","Greece","Hungary","Ireland","Italy","Latvia","Lithuania","Luxembourg","Malta","Netherlands","Poland","Portugal","Romania","Slovakia","Slovenia","Spain","Sweden"],
    yearReleased: 2024,
    summary: "World's first comprehensive legal framework on AI. Risk-based classification: Unacceptable, High, Limited, Minimal. Bans certain AI outright and imposes strict obligations on high-risk systems including conformity assessments, human oversight, and fundamental rights impact assessments.",
    industries: ["Healthcare","Finance","Law Enforcement","Education","Employment","Critical Infrastructure","Border Control","Justice"],
    latestUpdateDate: "2026-07-08",
    latestUpdateSummary: "Digital Omnibus on AI (Regulation (EU) 2026/1744) moved high-risk obligations to 2 December 2027 (Annex III, stand-alone) and 2 August 2028 (Annex I, in products). Prohibitions in force since February 2025, GPAI rules since August 2025, Article 50 transparency since August 2026. AI Office issued first enforcement guidance Q1 2026.",
    regulatingBody: "European Commission / EU AI Office",
    color: { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8", badge: "#dbeafe" },
    emoji: "🇪🇺",
    clauses: [
      { category: "Risk Classification", clause: "Article 6", parameter: "High-Risk AI", pillars: ["governance","risk"], description: "AI systems in Annex III sectors classified as high-risk with conformity assessment requirements.", biasConsideration: "High-risk classification explicitly targets systems affecting employment, education, and law enforcement where bias risk is greatest.", genderConsideration: "High-risk systems must not discriminate on grounds of sex or other protected characteristics.", complianceAction: "Conduct conformity assessment. Register in EU AI database before market placement.", riskLevel: "High" },
      { category: "Prohibited Practices", clause: "Article 5", subClauseRange: "Art. 5(1)(a)–(h)", parameter: "Unacceptable Risk AI", pillars: ["ethics","governance"], description: "Prohibits 8 categories of AI outright — no exemption, no conformity assessment path. All current AI use cases must be screened against every category. The review must be documented in writing.", subClauses: [
        { ref: "Art. 5(1)(a)", text: "Subliminal manipulation: AI using techniques below the threshold of consciousness to distort a person's behaviour in a way that causes or is reasonably likely to cause psychological or physical harm." },
        { ref: "Art. 5(1)(b)", text: "Exploitation of vulnerabilities: AI that exploits vulnerabilities of specific groups (age, disability, social or economic situation) to distort behaviour causing or likely to cause harm." },
        { ref: "Art. 5(1)(c)", text: "Biometric categorisation: Systems that categorise individuals based on biometric data to infer or deduce race, political opinions, trade-union membership, religious beliefs, sexual orientation or health data." },
        { ref: "Art. 5(1)(d)", text: "Social scoring by public authorities: Evaluation or classification of natural persons by public authorities based on social behaviour or personal characteristics leading to detrimental or unfavourable treatment." },
        { ref: "Art. 5(1)(e)", text: "Real-time remote biometric identification in public spaces for law enforcement — with narrow exceptions (missing children, imminent terror threat, serious criminal suspect) requiring prior authorisation." },
        { ref: "Art. 5(1)(f)", text: "Retrospective remote biometric identification: Use of 'post' real-time biometric identification systems against untargeted databases of biometric data scraped from the internet or CCTV footage." },
        { ref: "Art. 5(1)(g)", text: "Predictive policing: AI making individual risk assessments of natural persons for the purpose of predicting the commission of a criminal offence based solely on profiling or personality traits." },
        { ref: "Art. 5(1)(h)", text: "Emotion recognition: AI systems used to infer the emotions of natural persons in the areas of workplace and educational institutions, except for medical or safety reasons." },
      ], biasConsideration: "Prohibits AI exploiting vulnerabilities of specific demographic groups. Sub-clauses (a)–(d) directly address protected characteristics — bias screening must check against each.", genderConsideration: "Prohibition in (b) explicitly covers gender identity; (c) covers biometric inference of sex; (h) covers workplace surveillance that disproportionately affects women.", complianceAction: "Screen every current and planned AI use case against all 8 sub-clauses. Document the review in writing. Escalate any match to legal counsel immediately. Prohibitions have applied since 2 February 2025. Two further bans, on AI for non-consensual intimate imagery and child sexual abuse material, apply from 2 December 2026.", riskLevel: "Critical" },
      { category: "Conformity Assessment", clause: "Article 43", subClauseRange: "Art. 43, Annex IV", parameter: "High-Risk Conformity Assessment", pillars: ["governance","risk"], description: "Before market placement, providers of high-risk AI must complete a conformity assessment. Most Annex III systems: internal self-assessment against Annex IV technical documentation. Biometric / emotion recognition AI: third-party notified body assessment required.", subClauses: [
        { ref: "Art. 43(1)", text: "Most high-risk Annex III AI: internal conformity assessment by the provider against the Annex IV technical documentation requirements — no notified body required." },
        { ref: "Art. 43(2)", text: "Biometric identification, emotion recognition, and real-time biometric ID in public: third-party assessment by a EU-recognised notified body is mandatory." },
        { ref: "Annex IV §1", text: "Technical documentation must cover: system description, design/development methods, training/validation/test data, monitoring procedures, standards applied, and EU declaration of conformity." },
        { ref: "Art. 49 — EU AI Database", text: "High-risk AI systems must be registered in the EU AI Act database before market placement. Registration is public and identifies system, provider, and intended purpose." },
      ], biasConsideration: "Annex IV documentation requires a bias examination of training data and performance metrics disaggregated by demographic groups — this is the evidentiary backbone of the conformity assessment.", genderConsideration: "Fairness evaluation must be included in technical documentation — performance should be disaggregated by gender and other protected characteristics to demonstrate non-discrimination.", complianceAction: "For each high-risk AI: complete Annex IV technical documentation; determine whether self-assessment or notified body route applies; register in EU AI database before go-live; retain documentation for 10 years.", riskLevel: "High" },
      { category: "Transparency", clause: "Article 13", parameter: "High-Risk Transparency", pillars: ["ethics","governance"], description: "High-risk AI must be transparent enough for deployers to understand and interpret outputs. Instructions for use required. Deployers must be informed of system capabilities, limitations, and intended purpose.", biasConsideration: "Disclosure of training data characteristics, known bias limitations, and demographic performance gaps mandatory in instructions for use.", genderConsideration: "Instructions for use must explain how the system handles gender-related data inputs and any performance variation by demographic group.", complianceAction: "Produce technical documentation and plain-language instructions for use. Document known limitations and edge cases. Update on significant change.", riskLevel: "High" },
      { category: "Human Oversight", clause: "Article 14", parameter: "Human-in-the-Loop", pillars: ["governance","ethics"], description: "High-risk AI must allow humans to oversee, intervene, and override during operation.", biasConsideration: "Override required where outputs may affect protected groups.", genderConsideration: "Override capability mandatory in systems making decisions on gender or protected grounds.", complianceAction: "Design override controls and audit trails. Train operators.", riskLevel: "High" },
      { category: "Data Governance", clause: "Article 10", parameter: "Training Data Requirements", pillars: ["privacy","ethics"], description: "Training and test datasets must be relevant, representative, and free of errors. Bias examination mandatory.", biasConsideration: "Datasets examined for biases affecting health, safety, or fundamental rights.", genderConsideration: "Gender balance and representativeness in training data explicitly required.", complianceAction: "Document data sources, lineage, and bias examination results.", riskLevel: "High" },
      { category: "GPAI Models", clause: "Article 51–55", parameter: "General Purpose AI", pillars: ["risk","governance"], description: "GPAI models above 10^25 FLOPs classified as systemic risk with additional obligations.", biasConsideration: "Systemic GPAI models must assess and mitigate discriminatory outputs at scale.", genderConsideration: "Adversarial testing must include gender bias and stereotyping scenarios.", complianceAction: "Register in EU AI database. Submit technical documentation to AI Office.", riskLevel: "High" },
      { category: "Fundamental Rights", clause: "Article 27", parameter: "Rights Impact Assessment", pillars: ["ethics","privacy","risk"], description: "Deployers of high-risk AI must conduct fundamental rights impact assessments before deployment.", biasConsideration: "Assessment must address impacts on minority groups and marginalised communities.", genderConsideration: "Gender impact assessment is a mandatory component of the FRIA.", complianceAction: "Complete FRIA template. Publish results. Register in EU database.", riskLevel: "High" },
      { category: "Penalties", clause: "Article 99", parameter: "Fines", pillars: ["risk"], description: "Prohibited practices: up to €35M or 7% global turnover. High-risk violations: €15M or 3%.", biasConsideration: "Discriminatory AI use can trigger the highest fine tier.", genderConsideration: "Gender-based AI discrimination falls under maximum penalty provisions.", complianceAction: "Establish compliance programme and internal AI audit function.", riskLevel: "Critical" },
    ],
  },
  {
    id: "nist-ai-rmf",
    name: "NIST AI RMF",
    geography: "United States / International",
    type: "Framework",
    countries: ["United States"],
    yearReleased: 2023,
    summary: "Voluntary framework for managing AI risks across four functions: Govern, Map, Measure, Manage. Widely adopted internationally. Companion NIST AI 600-1 (2024) addresses generative AI risks specifically.",
    industries: ["All Sectors","Finance","Healthcare","Government","Technology","Defence"],
    latestUpdateDate: "2025-12-01",
    latestUpdateSummary: "Sector-specific profiles (financial, healthcare) published July 2024. NIST AI 600-1 for GenAI published August 2024. Draft Cyber AI Profile (cybersecurity for AI systems) published December 2025 for comment. Increasingly referenced by OCC, CFPB, and HHS in supervisory guidance.",
    regulatingBody: "NIST (National Institute of Standards and Technology)",
    color: { bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d", badge: "#dcfce7" },
    emoji: "🇺🇸",
    clauses: [
      { category: "GOVERN", clause: "GOVERN 1", parameter: "Risk Policies", pillars: ["governance","risk"], description: "Establish policies, processes, and accountability for AI risk management across the organisation.", biasConsideration: "Policies must include algorithmic fairness and bias as risk categories.", genderConsideration: "Diverse governance teams recommended to surface gender-related risks.", complianceAction: "Appoint AI risk owner. Document AI risk appetite and tolerance levels.", riskLevel: "High" },
      { category: "GOVERN", clause: "GOVERN 4", parameter: "Organisational Culture", pillars: ["governance","ethics"], description: "Foster AI risk awareness across all functions including non-technical staff.", biasConsideration: "Training must include AI fairness and bias literacy.", genderConsideration: "Inclusive team composition reduces gender-related blind spots.", complianceAction: "Deliver AI risk training. Measure awareness. Include in performance expectations.", riskLevel: "Medium" },
      { category: "MAP", clause: "MAP 1", parameter: "Context Establishment", pillars: ["ethics","risk"], description: "Identify context: intended users, affected groups, and operational environment.", biasConsideration: "Explicitly identify vulnerable populations disproportionately impacted.", genderConsideration: "Disaggregate impact analysis by gender and intersectional characteristics.", complianceAction: "Complete stakeholder mapping. Document affected populations.", riskLevel: "High" },
      { category: "MAP", clause: "MAP 3", parameter: "Risk Categorisation", pillars: ["risk","ethics"], description: "Categorise AI risks by likelihood and impact across technical, societal, and organisational dimensions.", biasConsideration: "Bias and fairness risks included as explicit risk categories.", genderConsideration: "Gender-related harms included in societal risk register.", complianceAction: "Populate risk register with AI-specific categories. Review quarterly.", riskLevel: "High" },
      { category: "MEASURE", clause: "MEASURE 2", parameter: "Risk Measurement", pillars: ["risk","ethics"], description: "Quantify AI risks using defined metrics. Fairness metrics include: demographic parity, equalised odds, and calibration. Performance results must be disaggregated by gender, age, ethnicity, and other protected characteristics. A baseline established pre-deployment is compared against ongoing production metrics.", biasConsideration: "Measure disparate impact across demographic groups using demographic parity and equalised odds. A named person with authority to intervene reviews results when thresholds are breached.", genderConsideration: "Disaggregate performance metrics by gender across every model version. Track gaps over time. Flag statistically significant divergence from baseline.", complianceAction: "Define fairness metric thresholds before deployment. Establish disaggregated baseline. Monitor post-launch. Assign a reviewer with authority to halt or retrain the model.", riskLevel: "High" },
      { category: "MEASURE", clause: "MEASURE 4", parameter: "Feedback Mechanisms", pillars: ["ethics","governance"], description: "Channels for affected individuals to report AI-related harms.", biasConsideration: "Feedback channels accessible to underrepresented and vulnerable groups.", genderConsideration: "Disaggregate feedback reports by gender where lawful.", complianceAction: "Build feedback portal. Assign review owner. Set SLA for response.", riskLevel: "Medium" },
      { category: "MANAGE", clause: "MANAGE 1", parameter: "Risk Response", pillars: ["risk","governance"], description: "Prioritise and respond to AI risks: mitigate, transfer, accept, or avoid.", biasConsideration: "Bias risks above threshold trigger mandatory mitigation, not acceptance.", genderConsideration: "Systems with gender performance gaps should be retrained or restricted.", complianceAction: "Implement risk treatment plans. Track to closure. Report to leadership.", riskLevel: "High" },
      { category: "MANAGE", clause: "MANAGE 3", parameter: "Incident Response", pillars: ["risk","governance"], description: "Defined AI incident response playbook covering bias events, model failures, and harmful outputs. Playbook must be tested via a tabletop exercise at least annually. AI incidents are logged, investigated, root-cause analysed, and tracked to resolution.", biasConsideration: "Bias incidents follow the same escalation path as security incidents — defined severity levels, named owners, mandatory root cause analysis.", genderConsideration: "Gender discrimination is defined as a specific AI incident type with its own response steps, affected-party notification, and remediation timeline.", complianceAction: "Document AI incident playbook. Run annual tabletop exercise. Maintain AI incident log. Review playbook after each real incident.", riskLevel: "High" },
    ],
  },
  {
    id: "nist-csf",
    name: "NIST CSF 2.0",
    geography: "United States / International",
    type: "Framework",
    countries: ["United States"],
    yearReleased: 2024,
    summary: "Updated Cybersecurity Framework adding a new GOVERN function, AI and ML system security controls, and supply chain risk management. Version 2.0 broadens applicability to all organisations beyond critical infrastructure.",
    industries: ["Critical Infrastructure","Finance","Healthcare","Technology","Government","Manufacturing"],
    latestUpdateDate: "2024-02-26",
    latestUpdateSummary: "CSF 2.0 released February 2024. New GOVERN function. AI/ML security addressed in implementation guides. Quick-start guides for SMBs and enterprises published.",
    regulatingBody: "NIST (National Institute of Standards and Technology)",
    color: { bg: "#fdf4ff", border: "#e9d5ff", text: "#7e22ce", badge: "#f3e8ff" },
    emoji: "🔒",
    clauses: [
      { category: "GOVERN", clause: "GV.OC", parameter: "Organisational Context", pillars: ["governance","risk"], description: "Understand mission, stakeholder expectations, and dependencies — now including AI/ML systems.", biasConsideration: "AI system risks to equity considered alongside security risks.", genderConsideration: "Stakeholder mapping includes groups asymmetrically impacted by AI security failures.", complianceAction: "Update organisational risk profile to include AI assets and threat vectors.", riskLevel: "Medium" },
      { category: "GOVERN", clause: "GV.RM", parameter: "Risk Management Strategy", pillars: ["governance","risk"], description: "Risk management strategy and risk tolerance including AI-enabled systems and supply chain.", biasConsideration: "AI fairness risk tolerance defined alongside cybersecurity risk tolerance.", genderConsideration: "Risk tolerance statements address harms to protected groups from AI system compromise.", complianceAction: "Revise risk appetite statements. Include AI in enterprise risk register.", riskLevel: "High" },
      { category: "IDENTIFY", clause: "ID.AM", parameter: "Asset Management", pillars: ["governance","privacy"], description: "Inventory AI/ML models and training datasets as organisational assets.", biasConsideration: "Training datasets flagged with fairness classification and bias documentation.", genderConsideration: "Gender-sensitive data assets identified and subjected to enhanced controls.", complianceAction: "Extend CMDB to include AI models, training data, inference endpoints.", riskLevel: "High" },
      { category: "IDENTIFY", clause: "ID.SC", parameter: "Supply Chain Risk", pillars: ["risk","governance"], description: "Assess risks from third-party AI model providers and data vendors.", biasConsideration: "Third-party AI model bias assessments required during vendor onboarding.", genderConsideration: "Vendor-supplied models assessed for gender bias before procurement.", complianceAction: "Add AI security questionnaire to vendor assessment. Review annually.", riskLevel: "High" },
      { category: "PROTECT", clause: "PR.DS", parameter: "Data Security", pillars: ["privacy","risk"], description: "Protect data at rest and in transit, including AI training datasets and model weights.", biasConsideration: "Sensitive demographic data in training sets protected with additional access controls.", genderConsideration: "Gender data in AI training corpora classified as sensitive. Access audited.", complianceAction: "Apply encryption and access controls to AI training data. Audit quarterly.", riskLevel: "High" },
      { category: "DETECT", clause: "DE.AE", parameter: "Anomaly Detection", pillars: ["risk","ethics"], description: "Detect adversarial attacks on AI models: poisoning, inversion, prompt injection.", biasConsideration: "Monitor for adversarial inputs designed to trigger discriminatory outputs.", genderConsideration: "Alert on outputs showing statistically significant gender performance disparity vs. baseline.", complianceAction: "Implement AI-specific anomaly detection. Assign SOC playbook.", riskLevel: "High" },
      { category: "RESPOND", clause: "RS.CO", parameter: "Incident Communication", pillars: ["governance","risk"], description: "Communicate AI model compromise to stakeholders, regulators, and affected individuals.", biasConsideration: "Bias-related AI incidents communicated to affected demographic groups.", genderConsideration: "Gender-specific harm notifications issued where AI compromise caused discriminatory outcomes.", complianceAction: "Define AI incident notification templates. Assign communications owner.", riskLevel: "Medium" },
      { category: "RECOVER", clause: "RC.RP", parameter: "Recovery Planning", pillars: ["risk","ethics"], description: "Execute recovery plans for AI incidents including model rollback and data remediation.", biasConsideration: "Fairness re-evaluation of restored AI models before production re-deployment.", genderConsideration: "Post-incident gender bias audit required before restoring AI affecting sensitive decisions.", complianceAction: "Include AI model rollback in DR plan. Test recovery procedures annually.", riskLevel: "High" },
    ],
  },
  {
    id: "iso-42001",
    name: "ISO 42001",
    geography: "International",
    type: "Standard",
    countries: ["Global — 167 ISO member nations"],
    yearReleased: 2023,
    summary: "First international AI Management System (AIMS) standard. Certifiable like ISO 27001. Provides requirements for establishing, implementing, maintaining, and improving an AI management system. Covers responsible development, deployment, and use of AI.",
    industries: ["All Sectors","Technology","Finance","Healthcare","Manufacturing","Government"],
    latestUpdateDate: "2023-12-18",
    latestUpdateSummary: "Published December 2023. Certification bodies began issuing certificates Q1 2024. Companion standards ISO 42002 (AI risk) and ISO 42003 (transparency) in development.",
    regulatingBody: "ISO / IEC JTC 1/SC 42",
    color: { bg: "#fff7ed", border: "#fed7aa", text: "#c2410c", badge: "#ffedd5" },
    emoji: "🌐",
    clauses: [
      { category: "Context", clause: "Clause 4", parameter: "Understanding Context", pillars: ["governance","ethics"], description: "Determine external/internal issues relevant to AI management. Identify interested parties.", biasConsideration: "Interested parties include groups affected by AI bias and discriminatory outcomes.", genderConsideration: "Gender equality identified as a relevant external issue.", complianceAction: "Document context analysis. Map interested parties. Review annually.", riskLevel: "Medium" },
      { category: "Leadership", clause: "Clause 5", parameter: "AI Policy", pillars: ["governance","ethics"], description: "Top management establishes AI policy including commitments to responsible AI.", biasConsideration: "AI policy must commit to fairness, non-discrimination, and bias mitigation.", genderConsideration: "Policy commitment to gender equity in AI design and outcomes required.", complianceAction: "Draft and approve AI policy at board level. Communicate internally and externally.", riskLevel: "High" },
      { category: "Planning", clause: "Clause 6", parameter: "AI Risk Assessment", pillars: ["risk","ethics"], description: "Process for identifying, analysing, and evaluating AI risks across full lifecycle.", biasConsideration: "Bias risk formally assessed using documented methodology for each AI system.", genderConsideration: "Gender impact included as mandatory risk dimension in AI risk register.", complianceAction: "Complete AI risk assessment for all in-scope systems. Review on significant change.", riskLevel: "High" },
      { category: "Support", clause: "Clause 7", parameter: "Competence & Awareness", pillars: ["governance","ethics"], description: "Persons affecting AI performance must be competent. Awareness across all roles.", biasConsideration: "AI fairness competency included in role requirements for developers and deployers.", genderConsideration: "Gender bias awareness training included in competency framework.", complianceAction: "Assess competency gaps. Deliver training. Maintain records.", riskLevel: "Medium" },
      { category: "Operation", clause: "Clause 8", parameter: "AI Impact Assessment (AIIA)", pillars: ["ethics","privacy","risk"], description: "AI Impact Assessment (Annex B) is mandatory before deployment. Assesses impacts on individuals, groups, and society. Must include disparate impact analysis across demographic groups — gender, ethnicity, age, disability. Person with authority to halt deployment must review findings before go-live.", biasConsideration: "Disparate impact analysis across demographic segments is a required output of the AIIA. Unacceptable bias findings must trigger a stop/redesign — not just a note to monitor.", genderConsideration: "Gender impact is a mandatory dimension of the AIIA. The assessment must document gender-specific risks, mitigation measures, and residual risk acceptance rationale.", complianceAction: "Complete AIIA using Annex B template for all in-scope AI systems. Include disparate impact analysis. Obtain sign-off from a person with authority to halt deployment. Retain records.", riskLevel: "High" },
      { category: "Operation", clause: "Clause 8.4", parameter: "Responsible AI Use", pillars: ["ethics","governance"], description: "Controls for responsible AI use: human oversight, data quality, transparency, accountability.", biasConsideration: "Controls must detect and respond to biased outputs in production.", genderConsideration: "Monitoring for gender performance disparity included in operational controls.", complianceAction: "Implement monitoring dashboard. Set alert thresholds. Assign ownership.", riskLevel: "High" },
      { category: "Evaluation", clause: "Clause 9", parameter: "AI Audit", pillars: ["governance","risk"], description: "Internal audits of AI management system at planned intervals.", biasConsideration: "Internal audit scope includes fairness metrics and bias incident review.", genderConsideration: "Gender equity in AI outcomes reviewed as standing management review agenda item.", complianceAction: "Plan and execute annual internal audit. Present findings to top management.", riskLevel: "High" },
      { category: "Improvement", clause: "Clause 10", parameter: "Continual Improvement", pillars: ["governance","ethics"], description: "Continually improve AI management system. Correct nonconformities.", biasConsideration: "Bias-related nonconformities trigger root cause analysis and preventive action.", genderConsideration: "Gender performance gaps treated as nonconformities requiring corrective action.", complianceAction: "Maintain corrective action register. Track to closure. Report improvement trends.", riskLevel: "Medium" },
    ],
  },
  {
    id: "fair",
    name: "FAIR",
    geography: "International",
    type: "Methodology",
    countries: ["Global — framework-based"],
    yearReleased: 2005,
    summary: "Factor Analysis of Information Risk — the only international quantitative model for cybersecurity and operational risk. FAIR-AI extension (2023) applies the methodology to ML system risks including bias, model degradation, and adversarial attacks.",
    industries: ["Finance","Insurance","Technology","Healthcare","Energy","Government"],
    latestUpdateDate: "2023-10-01",
    latestUpdateSummary: "FAIR-AI taxonomy published October 2023. Integration guidance with NIST AI RMF published 2024. ML-specific risk scenarios mapped to FAIR loss factors.",
    regulatingBody: "FAIR Institute (Open Group)",
    color: { bg: "#f0fdf4", border: "#bbf7d0", text: "#166534", badge: "#dcfce7" },
    emoji: "📊",
    clauses: [
      { category: "Risk Taxonomy", clause: "FAIR Core", parameter: "Loss Event Frequency", pillars: ["risk"], description: "Measure how often a loss event is likely to occur: Threat Event Frequency × Vulnerability.", biasConsideration: "Biased AI outputs modelled as a loss event type with frequency estimation.", genderConsideration: "Gender-discriminatory AI decisions quantified as a loss event category.", complianceAction: "Map AI risk scenarios to FAIR loss taxonomy. Estimate frequency from historical data.", riskLevel: "High" },
      { category: "Risk Taxonomy", clause: "FAIR Core", parameter: "Loss Magnitude", pillars: ["risk"], description: "Estimate size of loss: Primary Loss (direct operational cost, remediation) and Secondary Loss (reputational, regulatory). EU AI Act fine ranges — €35M or 7% global turnover for prohibited AI, €15M or 3% for high-risk violations — and GDPR fine ranges (€20M or 4%) are incorporated into Secondary Loss Magnitude estimates.", biasConsideration: "Regulatory fines from discriminatory AI under GDPR (Art. 83), EU AI Act (Art. 99), and US equal credit/fair lending laws modelled as probability-weighted secondary loss.", genderConsideration: "Gender discrimination litigation (employment tribunal awards, class action settlements) and brand reputational damage quantified as loss magnitude inputs.", complianceAction: "Build loss magnitude tables for AI risk scenarios incorporating EU AI Act and GDPR penalty ranges. Validate ranges with legal counsel. Present as exceedance curves to board.", riskLevel: "High" },
      { category: "Threat Analysis", clause: "FAIR-AI", parameter: "Threat Actor Identification", pillars: ["risk","ethics"], description: "Identify threat communities: adversarial attackers, malicious insiders, third-party vendors, unintentional actors.", biasConsideration: "Biased training data providers identified as unintentional threat actors.", genderConsideration: "Systemic underrepresentation of gender groups in training data modelled as a threat scenario.", complianceAction: "Document AI threat landscape. Map to asset inventory. Prioritise by likelihood.", riskLevel: "High" },
      { category: "Vulnerability", clause: "FAIR-AI", parameter: "AI Model Vulnerability", pillars: ["risk","ethics"], description: "Assess susceptibility to adversarial attacks, data poisoning, model inversion, prompt injection.", biasConsideration: "Bias amplification through fine-tuning assessed as a vulnerability dimension.", genderConsideration: "Gender stereotype reinforcement in generative AI modelled as an exploitable vulnerability.", complianceAction: "Conduct AI penetration test and red team exercise. Document findings.", riskLevel: "High" },
      { category: "Quantification", clause: "FAIR-AI", parameter: "Probabilistic Quantification", pillars: ["risk"], description: "Monte Carlo simulation produces probability distributions of risk exposure in dollar terms.", biasConsideration: "Bias-related regulatory fine distributions modelled using EU AI Act and GDPR penalty ranges.", genderConsideration: "Gender discrimination settlement probability distributions in loss exceedance curves.", complianceAction: "Build FAIR risk models. Present results to board as financial exposure.", riskLevel: "Medium" },
      { category: "Risk Communication", clause: "FAIR Core", parameter: "Executive Risk Reporting", pillars: ["governance","risk"], description: "Communicate AI risk in financial terms meaningful to executives and board.", biasConsideration: "Fairness risks presented in financial terms alongside security risks.", genderConsideration: "Gender bias risk exposure included in board-level AI risk dashboard.", complianceAction: "Produce quarterly AI risk report in FAIR format. Present to Risk Committee.", riskLevel: "Medium" },
      { category: "Integration", clause: "FAIR + NIST", parameter: "Framework Integration", pillars: ["risk","governance"], description: "FAIR provides quantitative measurement layer to complement qualitative frameworks.", biasConsideration: "Bias control effectiveness measured quantitatively via FAIR risk reduction calculations.", genderConsideration: "Gender equity controls evaluated by measurable reduction in bias-related expected loss.", complianceAction: "Create cross-reference mapping between FAIR scenarios and NIST/ISO controls.", riskLevel: "Medium" },
    ],
  },
  {
    id: "aaia",
    name: "AAIA Certification",
    geography: "International",
    type: "Certification",
    countries: ["Global — internationally recognised certification"],
    yearReleased: 2023,
    summary: "AI Audit Institute certification for AI auditors. Covers governance, risk, bias, explainability, robustness, and data quality across 7 audit domains. Increasingly required by regulators and procurement bodies when engaging AI vendors.",
    industries: ["All Sectors","Finance","Healthcare","Technology","Government","Consulting"],
    latestUpdateDate: "2024-03-01",
    latestUpdateSummary: "CAAIA exam updated March 2024 to include EU AI Act conformity assessment, generative AI audit methodology, and NIST AI RMF alignment.",
    regulatingBody: "Responsible AI Institute",
    color: { bg: "#fdf2f8", border: "#f9a8d4", text: "#9d174d", badge: "#fce7f3" },
    emoji: "🏅",
    clauses: [
      { category: "Audit Governance", clause: "Domain 1", parameter: "AI Audit Charter", pillars: ["governance"], description: "Establish scope, authority, and independence of AI audit function. Aligned with IIA standards.", biasConsideration: "Audit charter explicitly includes algorithmic fairness review in scope.", genderConsideration: "Gender equity audits conducted as a mandatory component of AI system review.", complianceAction: "Draft and approve AI audit charter. Present to audit committee for ratification.", riskLevel: "High" },
      { category: "Audit Planning", clause: "Domain 2", parameter: "Risk-Based Audit Planning", pillars: ["risk","governance"], description: "Conduct risk-based planning to prioritise AI systems for audit.", biasConsideration: "Systems with highest potential for discriminatory outputs prioritised in audit plan.", genderConsideration: "AI systems affecting employment, credit, healthcare audited for gender equity first.", complianceAction: "Produce annual AI audit plan approved by audit committee.", riskLevel: "High" },
      { category: "Bias Audit", clause: "Domain 3", parameter: "Algorithmic Bias Testing", pillars: ["ethics"], description: "Test AI models for disparate impact and disparate treatment across protected characteristics.", biasConsideration: "Structured bias testing using demographic parity, equalised odds, and calibration metrics.", genderConsideration: "Gender as mandatory protected characteristic in all bias audit engagements. Intersectional analysis required.", complianceAction: "Apply standardised bias testing suite. Document findings. Recommend remediation.", riskLevel: "Critical" },
      { category: "Explainability", clause: "Domain 4", parameter: "AI Explainability Review", pillars: ["ethics","governance"], description: "Assess whether AI systems produce explanations adequate for regulatory compliance.", biasConsideration: "Explanations reviewed for whether they obscure or reveal discriminatory decision logic.", genderConsideration: "Test whether explanation quality differs by gender of affected individual.", complianceAction: "Interview end users. Test explanation outputs. Benchmark against regulatory requirements.", riskLevel: "High" },
      { category: "Data Quality", clause: "Domain 5", parameter: "Training Data Review", pillars: ["privacy","ethics"], description: "Audit training data for representativeness, accuracy, and freedom from historical biases.", biasConsideration: "Assess whether training data perpetuates historical discrimination.", genderConsideration: "Gender representation in training data measured. Historical underrepresentation flagged.", complianceAction: "Sample training data. Compare demographic distributions. Report gaps.", riskLevel: "High" },
      { category: "Governance Audit", clause: "Domain 6", parameter: "AI Governance Effectiveness", pillars: ["governance","ethics"], description: "Evaluate effectiveness of AI governance: policies, roles, oversight, accountability.", biasConsideration: "Governance audit assesses whether bias incidents are escalated and resolved systematically.", genderConsideration: "Diversity of AI governance committee assessed as a governance quality indicator.", complianceAction: "Interview governance stakeholders. Review meeting minutes. Test escalation path.", riskLevel: "High" },
      { category: "Reporting", clause: "Domain 7", parameter: "Audit Reporting & Follow-Up", pillars: ["governance","risk"], description: "Produce audit reports with findings, risk ratings, and recommendations. Track corrective actions.", biasConsideration: "Bias findings rated using standardised severity scale. Critical findings require immediate response.", genderConsideration: "Gender equity findings tracked separately with dedicated follow-up timeline.", complianceAction: "Issue draft report. Obtain management response. Track to closure. Report to audit committee.", riskLevel: "High" },
    ],
  },
  {
    id: "korea-ai-basic-act",
    name: "South Korea AI Basic Act",
    geography: "Asia Pacific",
    type: "Regulation",
    countries: ["South Korea"],
    yearReleased: 2025,
    summary: "South Korea's comprehensive AI framework law — the first in Asia to consolidate 19 separate AI bills into a single statute. Classifies AI by impact level, requires pre-deployment risk assessments, mandates AI-generated content disclosure, and establishes fundamental rights impact assessments for high-impact systems. In force January 22, 2026.",
    industries: ["All Sectors","Healthcare","Finance","Transportation","Energy","Employment","Education","Technology"],
    latestUpdateDate: "2026-01-22",
    latestUpdateSummary: "In force January 22, 2026. Ministry of Science and ICT enforcement decree finalised. High-impact AI threshold: systems trained with ≥10²⁶ FLOPs or operating in healthcare, energy, transport, hiring, or biometric sectors. Phased guidance period — penalties follow after initial support phase.",
    regulatingBody: "Ministry of Science and ICT (MSIT)",
    color: { bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d", badge: "#dcfce7" },
    emoji: "🇰🇷",
    clauses: [
      { category: "Scope & Classification", clause: "Article 2", parameter: "High-Impact AI Definition", pillars: ["governance","risk"], description: "High-impact AI = systems trained with ≥10²⁶ FLOPs OR operating in healthcare, energy, transportation, hiring/employment, or biometric analysis. Extraterritorial: applies to overseas AI affecting the South Korean market.", biasConsideration: "Employment and hiring AI is explicitly high-impact — must undergo bias examination before deployment.", genderConsideration: "Biometric analysis systems classified high-impact — gender inference from biometrics subject to full compliance burden.", complianceAction: "Classify every AI system against both the compute threshold and the sector list. Document classification determination in writing.", riskLevel: "High" },
      { category: "Pre-Deployment", clause: "Article 28–30", parameter: "AI Risk Assessment", pillars: ["risk","governance"], description: "High-impact AI operators must conduct a risk assessment before deploying AI in any product or service. Assessment covers safety measures, fundamental rights impacts, and disclosure obligations.", biasConsideration: "Risk assessment must address discriminatory outputs and demographic performance gaps.", genderConsideration: "Fundamental rights impact on gender equality is a mandatory assessment dimension.", complianceAction: "Complete pre-deployment risk assessment for every high-impact AI system. Retain documentation. Re-assess on material update.", riskLevel: "High" },
      { category: "Transparency", clause: "Article 32", parameter: "AI Use Disclosure", pillars: ["ethics","governance"], description: "Operators must notify users in advance if a product or service uses AI. Disclosure must be clear and prominent — not buried in terms of service.", biasConsideration: "Transparency enables users to seek human review of AI-driven decisions that may be discriminatory.", genderConsideration: "Disclosure requirements apply to all AI systems regardless of the gender of the affected user.", complianceAction: "Audit all customer-facing AI touchpoints. Add explicit 'this service uses AI' disclosure at first interaction.", riskLevel: "Medium" },
      { category: "Generative AI", clause: "Article 33", parameter: "AI-Generated Content Labelling", pillars: ["ethics","governance"], description: "Generative AI operators must clearly label AI-generated sound, image, or video that is difficult to distinguish from human-created content. Applies to text-to-image, deepfake-style synthesis, and AI voiceovers.", biasConsideration: "Labelling enables audiences to critically assess AI-generated content that may embed stereotypes or bias.", genderConsideration: "AI-generated content depicting or referencing individuals must be labelled — particularly relevant for image synthesis systems with gender implications.", complianceAction: "Implement content labelling for all AI-generated media outputs. Design disclosure into the generation pipeline, not as a post-production step.", riskLevel: "Medium" },
      { category: "Rights Assessment", clause: "Article 35", parameter: "Fundamental Rights Impact Assessment", pillars: ["ethics","privacy","risk"], description: "High-impact AI operators must designate a local representative in South Korea and conduct fundamental rights impact assessments before deployment.", biasConsideration: "Assessment must explicitly address discriminatory impacts on protected groups.", genderConsideration: "Gender equity assessment is a mandatory component — intersectional analysis recommended.", complianceAction: "Appoint South Korea local representative (required for overseas operators). Conduct and document fundamental rights assessment. Retain for regulatory inspection.", riskLevel: "High" },
      { category: "Penalties", clause: "Article 56", parameter: "Enforcement & Fines", pillars: ["risk"], description: "Fines up to KRW 30 million (~USD 21,000) for violations. Potential imprisonment. Initial enforcement takes a phased approach — guidance and support before administrative penalties. First enforcement decisions expected late 2026.", biasConsideration: "Discriminatory AI deployment triggering rights harms increases fine exposure.", genderConsideration: "Gender-based harm from AI deployment falls within the fundamental rights violation enforcement pathway.", complianceAction: "Establish South Korea AI compliance programme. Monitor MSIT enforcement guidance. Build evidence file for each high-impact AI system.", riskLevel: "Medium" },
    ],
  },
  {
    id: "china-anthropomorphic-ai",
    name: "China Anthropomorphic AI Measures",
    geography: "Asia Pacific",
    type: "Regulation",
    countries: ["China"],
    yearReleased: 2026,
    summary: "The world's first regulation specifically governing AI companion and anthropomorphic services — AI that simulates human personality, emotion, and social interaction. Mandates opt-in consent, dedicated protections for minors and the elderly, addiction intervention mechanisms, and human takeover requirements for psychological distress scenarios. Effective July 15, 2026.",
    industries: ["Technology","Consumer Apps","Social Media","Healthcare","Education","Entertainment"],
    latestUpdateDate: "2026-04-10",
    latestUpdateSummary: "Announced April 10, 2026 by CAC, NDRC, MIIT, MPS, and SAMR jointly. Effective July 15, 2026. First regulation globally targeting AI companion/emotional interaction services as a specific category.",
    regulatingBody: "Cyberspace Administration of China (CAC) + NDRC + MIIT + MPS + SAMR",
    color: { bg: "#fff7ed", border: "#fed7aa", text: "#c2410c", badge: "#ffedd5" },
    emoji: "🇨🇳",
    clauses: [
      { category: "Scope", clause: "Article 2", parameter: "Covered Services", pillars: ["governance","ethics"], description: "Applies to any provider offering AI services that simulate human personality traits, thinking patterns, and communication styles and engage in emotional interaction through text, image, audio, or video — within PRC territory.", biasConsideration: "Services simulating human interaction must not embed stereotypes or discriminatory interaction patterns.", genderConsideration: "AI companions must not reinforce gender stereotypes or enable gender-based harassment through simulated personas.", complianceAction: "Determine whether any product feature involves emotional simulation or human-likeness — if yes, full compliance required by July 15, 2026.", riskLevel: "High" },
      { category: "Consent", clause: "Article 4–5", parameter: "Opt-In Data Consent", pillars: ["privacy","ethics"], description: "Opt-in consent required for user data collection and model training — not opt-out. Users must actively consent before any personal or emotional data is used. Reverses the default that applies to most services.", biasConsideration: "Opt-in default prevents marginalised users from being unknowingly enrolled in training data collection.", genderConsideration: "Consent mechanisms must be equally accessible and comprehensible to all users regardless of gender or digital literacy.", complianceAction: "Redesign consent flows from opt-out to opt-in. Separate consent for data collection, model training, and emotional interaction features.", riskLevel: "High" },
      { category: "Minor Protection", clause: "Article 8–9", parameter: "Under-14 & Under-18 Safeguards", pillars: ["ethics","governance"], description: "Virtual companion and virtual intimate relationship services are prohibited for minors. Parental consent required for emotional companionship services to users under 14. Minor mode must be activated on identification.", biasConsideration: "Protects minors from AI systems that could shape their understanding of relationships and social norms.", genderConsideration: "Prohibition on virtual intimate relationships prevents gender-based exploitation of minor users.", complianceAction: "Implement age verification at onboarding. Build minor mode that disables companion/intimate features. Register emergency contacts for under-14 users.", riskLevel: "Critical" },
      { category: "Vulnerable User Protection", clause: "Article 10", parameter: "Elderly User Safeguards", pillars: ["ethics","governance"], description: "Providers must identify elderly users and provide guidance on healthy service use, safety risk alerts, and protective measures per state provisions.", biasConsideration: "Elderly users at higher risk of AI dependency and financial exploitation — targeted protection mechanisms required.", genderConsideration: "Elderly women disproportionately targeted by emotional manipulation scams — specific risk mitigation required.", complianceAction: "Implement elderly user identification flow. Add in-app safety guidance. Design alerts triggered by interaction patterns associated with dependency risk.", riskLevel: "High" },
      { category: "Addiction Intervention", clause: "Article 11", parameter: "Dependency Detection & Intervention", pillars: ["ethics","governance"], description: "Providers must analyse user emotions and interaction patterns to identify dependency or addiction, and intervene with reminders and break suggestions. Unique to this regulation — no equivalent in any other jurisdiction.", biasConsideration: "Dependency detection must not be biased by the user's demographic profile.", genderConsideration: "Women at statistically higher risk of emotional dependency on companion AI — detection models must not under-flag for any gender group.", complianceAction: "Build interaction pattern analysis to detect dependency signals. Design intervention UX (break reminders, usage summaries, escalation to human support). Document detection methodology.", riskLevel: "High" },
      { category: "Crisis Response", clause: "Article 12", parameter: "Psychological Distress Protocol", pillars: ["ethics","governance"], description: "Template responses required for psychological distress situations. If self-harm or suicide is mentioned, human takeover is mandatory — AI cannot continue handling the conversation alone.", biasConsideration: "Crisis response must be equally sensitive and effective regardless of the user's demographic background.", genderConsideration: "Self-harm risk patterns differ by gender — crisis detection and response must be calibrated accordingly.", complianceAction: "Design psychological distress detection layer. Build template response library. Implement human escalation routing. Test detection sensitivity and false-negative rate.", riskLevel: "Critical" },
      { category: "Penalties", clause: "Article 29", parameter: "Enforcement", pillars: ["risk"], description: "Warnings or orders for rectification within a specified period. Service suspension if refusal to rectify or if circumstances are serious. Enforcement by CAC with co-regulators.", biasConsideration: "Service suspension is the primary penalty — reputational and commercial consequences for non-compliant providers.", genderConsideration: "Violations causing harm to minors or vulnerable groups likely to trigger the higher-severity enforcement pathway.", complianceAction: "Complete compliance assessment before July 15, 2026. Establish internal review cycle for all covered services quarterly.", riskLevel: "High" },
    ],
  },
  {
    id: "us-take-it-down",
    name: "TAKE IT DOWN Act",
    geography: "United States",
    type: "Regulation",
    countries: ["United States"],
    yearReleased: 2025,
    summary: "The first US federal law specifically addressing AI-generated deepfakes. Prohibits non-consensual publication of intimate imagery and AI-generated deepfakes intended to cause harm. Requires online platforms to establish notice-and-takedown systems with mandatory 48-hour removal. Signed May 19, 2025 — in force.",
    industries: ["Technology","Social Media","Consumer Apps","Entertainment","Media"],
    latestUpdateDate: "2025-05-19",
    latestUpdateSummary: "Signed into law May 19, 2025 (House: 409-2). FTC enforcement authority confirmed. First conviction under the Act: Ohio case, April 2026. Platforms required to maintain notice-and-takedown infrastructure — compliance audits expected to begin H2 2026.",
    regulatingBody: "Federal Trade Commission (FTC)",
    color: { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8", badge: "#dbeafe" },
    emoji: "🇺🇸",
    clauses: [
      { category: "Prohibition", clause: "Section 2", parameter: "Non-Consensual Intimate Imagery & Deepfakes", pillars: ["ethics","governance"], description: "Prohibits knowingly publishing non-consensual intimate imagery or AI-generated deepfakes (intimate or non-intimate) intended to cause harm to an identifiable person. Covers both real images and AI-synthesised content.", biasConsideration: "Deepfake harm disproportionately targets women, minorities, and public figures — prohibition directly addresses AI-enabled harassment at scale.", genderConsideration: "Women are the primary victims of non-consensual intimate imagery — this is the central harm the law was designed to address.", complianceAction: "Audit all user-generated content platforms for exposure to non-consensual deepfake uploads. Review moderation and detection capabilities against the prohibition scope.", riskLevel: "Critical" },
      { category: "Platform Obligations", clause: "Section 3", parameter: "Notice-and-Takedown System", pillars: ["governance","risk"], description: "Online platforms must establish a notice-and-takedown process. After notification, covered content must be removed within 48 hours. Platforms must maintain a clear, accessible reporting mechanism.", biasConsideration: "Takedown systems must be accessible to all affected users regardless of technical literacy or language.", genderConsideration: "Reporting mechanisms must be designed with victim experience in mind — women and non-binary individuals are the most frequent complainants.", complianceAction: "Build or audit existing content takedown infrastructure for the 48-hour SLA. Design accessible reporting flow. Train trust & safety teams on covered content categories.", riskLevel: "High" },
      { category: "Criminal Penalties", clause: "Section 4", parameter: "Imprisonment & Fines", pillars: ["risk"], description: "Criminal penalties of up to 3 years imprisonment for distribution of non-consensual intimate AI-generated content. First criminal conviction issued April 2026 (Ohio case) — establishes that prosecutions are active.", biasConsideration: "Criminal enforcement creates deterrent effect that benefits the most at-risk communities.", genderConsideration: "Prosecution track record demonstrates the law is actively protecting women from AI-enabled sexual exploitation.", complianceAction: "Ensure all relevant staff understand the criminal liability exposure. Add to employee code of conduct and acceptable use policy.", riskLevel: "Critical" },
      { category: "FTC Enforcement", clause: "Section 5", parameter: "Civil Enforcement", pillars: ["risk","governance"], description: "FTC has civil enforcement authority against platforms that fail to establish or maintain the required notice-and-takedown systems. Platform liability attaches to systemic non-compliance, not individual uploads.", biasConsideration: "FTC enforcement focuses on whether platforms have adequate systems — not just individual bad actors.", genderConsideration: "Civil enforcement pathway enables systematic action against platforms that create environments where gender-based deepfake harm can proliferate.", complianceAction: "Document notice-and-takedown compliance programme. Retain records of takedown requests, response times, and content removal. Prepare for FTC inquiry readiness review.", riskLevel: "High" },
    ],
  },
  // ─── US STATE AI LAWS ──────────────────────────────────────────────────────
  {
    id: "colorado-ai-act",
    name: "Colorado AI Act",
    geography: "United States — Colorado",
    type: "Regulation",
    countries: ["United States"],
    yearReleased: 2024,
    summary: "Colorado SB 205 — the first comprehensive US state AI law. In force February 1, 2026. Prohibits algorithmic discrimination in high-risk AI systems affecting consequential decisions: employment, credit, housing, education, and healthcare. Applies to both AI developers and deployers.",
    industries: ["Finance","Healthcare","Employment","Education","Government"],
    latestUpdateDate: "2026-02-01",
    latestUpdateSummary: "In force February 1, 2026. Colorado AG has enforcement authority. Developers must disclose known limitations and bias risks to deployers. Deployers must complete annual impact assessments and provide consumers with a right to appeal automated decisions. First AG enforcement guidance expected H2 2026.",
    regulatingBody: "Colorado Attorney General",
    color: { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8", badge: "#dbeafe" },
    emoji: "🇺🇸",
    clauses: [
      { category: "Algorithmic Discrimination", clause: "§6-1-1703", parameter: "Non-Discrimination Obligation", pillars: ["ethics","governance"], description: "Developers and deployers must use reasonable care to protect consumers from known or reasonably foreseeable risks of algorithmic discrimination in high-risk AI systems.", biasConsideration: "Covers race, colour, ethnicity, sex, religion, age, national origin, disability, citizenship, primary language, and genetic information.", genderConsideration: "Sex is explicitly listed — gender-based algorithmic discrimination triggers liability for both developer and deployer.", complianceAction: "Conduct algorithmic impact assessments. Document bias testing methodology. Remediate disparities before deployment and on discovery.", riskLevel: "Critical" },
      { category: "Developer Obligations", clause: "§6-1-1704", parameter: "Developer Disclosure Requirements", pillars: ["governance","risk"], description: "Developers must disclose to deployers: purpose of high-risk AI, known limitations, bias risks, data governance practices, and performance metrics disaggregated by protected class.", biasConsideration: "Disaggregated performance metrics by protected class are a mandatory disclosure — not optional documentation.", genderConsideration: "Gender-disaggregated performance data must be provided. Known gender bias must be explicitly disclosed to deployers.", complianceAction: "Create developer disclosure package for each high-risk AI system. Update on significant model changes. Retain for 3 years.", riskLevel: "High" },
      { category: "Consumer Rights", clause: "§6-1-1706", parameter: "Appeal and Correction Rights", pillars: ["ethics","privacy"], description: "Consumers subject to consequential decisions by high-risk AI must be told AI was used, given a plain-language explanation, and offered an opportunity to correct errors or appeal.", biasConsideration: "Appeal mechanisms must be accessible to all consumer segments regardless of language or literacy.", genderConsideration: "Explanation notices must not use gendered language that signals demographic profiling.", complianceAction: "Build consumer-facing AI disclosure notice. Design appeal workflow. Train customer-facing staff on AI decision explanation.", riskLevel: "High" },
      { category: "Impact Assessment", clause: "§6-1-1705", parameter: "Annual Impact Assessment", pillars: ["risk","governance"], description: "Deployers of high-risk AI must complete an annual impact assessment covering: known risks of algorithmic discrimination, data governance, purpose limitations, and post-market monitoring plan.", biasConsideration: "Annual cadence ensures ongoing monitoring — not just pre-deployment assessment.", genderConsideration: "Impact assessment must explicitly evaluate gender-related harm scenarios for each high-risk AI system.", complianceAction: "Schedule annual AI impact assessments. Use standardised template. Retain records for 3 years.", riskLevel: "High" },
    ],
  },
  {
    id: "california-ai-regulation",
    name: "California AI Regulation",
    geography: "United States — California",
    type: "Regulation",
    countries: ["United States"],
    yearReleased: 2024,
    summary: "California has enacted multiple AI laws with active CPPA rulemaking underway. SB 1047 (large model safety) was vetoed September 2024. AB 2013 (training data transparency) and AB 302 (state AI inventory) signed 2024. California Privacy Protection Agency developing AI automated decision-making rules under CCPA — expected 2025–2026.",
    industries: ["Technology","Finance","Healthcare","Employment","Consumer Apps"],
    latestUpdateDate: "2025-01-01",
    latestUpdateSummary: "SB 1047 vetoed September 2024 — Governor cited risk to innovation. AB 2013 (training data transparency for generative AI) and AB 302 (state AI use inventory) signed. CPPA AI rulemaking expected 2025–2026 — will create consumer rights including opt-out, logic access, and human review for AI decisions under CCPA.",
    regulatingBody: "California Privacy Protection Agency (CPPA) / California AG",
    color: { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8", badge: "#dbeafe" },
    emoji: "🇺🇸",
    clauses: [
      { category: "Training Data Transparency", clause: "AB 2013 (2024)", parameter: "Generative AI Training Data Disclosure", pillars: ["governance","ethics"], description: "Generative AI systems deployed to Californians must disclose on developer websites: categories of training data, known limitations, and whether personal data was used.", biasConsideration: "Disclosure requirements extend to data categories that may reflect demographic composition — a precursor to full bias audit requirements.", genderConsideration: "Gender data or proxies in training corpora must be acknowledged in disclosures.", complianceAction: "Publish training data disclosure page. Update with each major model version. Include data category, source type, and known limitations.", riskLevel: "High" },
      { category: "CCPA AI Rulemaking", clause: "CPPA Rulemaking (2025–2026)", parameter: "Automated Decision-Making Rights", pillars: ["privacy","ethics"], description: "CPPA developing rules granting California residents rights over automated decision-making: right to opt out, right to access decision logic, and right to human review for consequential decisions including employment, credit, housing, and healthcare.", biasConsideration: "Right of access to decision logic enables consumer-side bias challenge — a significant shift in enforcement posture.", genderConsideration: "Gender-based profiling subject to opt-out rights. Consent required for AI use of gender-sensitive personal data.", complianceAction: "Monitor CPPA final rulemaking (expected 2026). Prepare consent mechanisms and logic-access infrastructure for California users.", riskLevel: "High" },
      { category: "SB 1047 — Vetoed", clause: "SB 1047 (vetoed Sep 2024)", parameter: "Large Model Safety — Withdrawn", pillars: ["governance","risk"], description: "Would have required large AI model developers (>$100M training cost) to implement safety frameworks, pre-deployment evaluations, and kill-switch capabilities. Vetoed by Governor Newsom as overly broad — cited innovation risk. Successor legislation expected.", biasConsideration: "Veto signals preference for targeted use-case regulation over broad model-level obligations — watch for narrower successor bills.", genderConsideration: "Proposed safety evaluations included demographic impact assessments — may resurface in narrower form.", complianceAction: "Monitor successor legislation. CPPA rulemaking is the active California AI compliance pathway for 2025–2026.", riskLevel: "Medium" },
    ],
  },
  {
    id: "texas-ai-bill",
    name: "Texas AI Governance (HB 4049)",
    geography: "United States — Texas",
    type: "Regulation",
    countries: ["United States"],
    yearReleased: 2025,
    summary: "Texas Responsible AI Governance Act — progressing through 2025 Texas legislative session. Mirrors Colorado AI Act: algorithmic discrimination prohibition, impact assessment requirements, consumer appeal rights for consequential AI decisions in credit, employment, housing, and education.",
    industries: ["Finance","Healthcare","Employment","Education"],
    latestUpdateDate: "2025-06-01",
    latestUpdateSummary: "HB 4049 advancing through Texas Legislature 2025 session. Closely mirrors Colorado AI Act in structure. If passed, Texas becomes the second major US state with comprehensive high-risk AI obligations. AG enforcement authority proposed. Effective date January 1, 2026 if passed on current timeline.",
    regulatingBody: "Texas Attorney General (proposed)",
    color: { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8", badge: "#dbeafe" },
    emoji: "🇺🇸",
    clauses: [
      { category: "Algorithmic Discrimination", clause: "§17.951 (proposed)", parameter: "Non-Discrimination", pillars: ["ethics","governance"], description: "Proposed prohibition on algorithmic discrimination in high-risk AI affecting consequential decisions — employment, credit, housing, education, and healthcare access. Protected class coverage mirrors Colorado AI Act.", biasConsideration: "Proposed protected classes: race, sex, religion, national origin, disability, age, and genetic information.", genderConsideration: "Sex-based algorithmic discrimination in high-risk AI decisions explicitly prohibited under proposed text.", complianceAction: "Monitor bill progress. Colorado AI Act compliance posture is largely transferable — document cross-state mapping.", riskLevel: "High" },
      { category: "Impact Assessment", clause: "§17.953 (proposed)", parameter: "Pre-Deployment Impact Assessment", pillars: ["risk","governance"], description: "High-risk AI deployers must complete impact assessments before deployment and annually thereafter. Assessments must cover bias risks, data governance, purpose limitations, and monitoring plan.", biasConsideration: "Annual assessment creates an ongoing bias monitoring obligation — not a one-time pre-deployment check.", genderConsideration: "Gender impact analysis is a required component of high-risk AI impact assessments under proposed rules.", complianceAction: "Design impact assessment templates to satisfy both Colorado and Texas simultaneously. Treat Texas as an imminent compliance obligation.", riskLevel: "High" },
    ],
  },
  {
    id: "illinois-ai-laws",
    name: "Illinois AI Laws",
    geography: "United States — Illinois",
    type: "Regulation",
    countries: ["United States"],
    yearReleased: 2020,
    summary: "Illinois has the most comprehensive US state AI employment law stack: Artificial Intelligence Video Interview Act (AIVIA, 2020) requires consent and annual bias audit for AI-driven hiring; Illinois Human Rights Act amendment (2022) prohibits AI discrimination in employment; SB 2185 (2025) expands to all AI-assisted employment decisions.",
    industries: ["Employment","HR Technology","Technology"],
    latestUpdateDate: "2025-01-01",
    latestUpdateSummary: "AIVIA (2020) in force — requires employer consent notice and annual independent bias audit for AI video interview tools. Illinois Human Rights Act amendment in force — AI employment decisions subject to anti-discrimination law. SB 2185 (2025) expands scope to all AI-assisted employment decisions including resume screening.",
    regulatingBody: "Illinois Department of Labor / Illinois Human Rights Commission",
    color: { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8", badge: "#dbeafe" },
    emoji: "🇺🇸",
    clauses: [
      { category: "AI Video Interviews", clause: "AIVIA — 820 ILCS 42/5", parameter: "Consent + Annual Bias Audit", pillars: ["ethics","governance"], description: "Employers using AI to evaluate video interviews must: (1) notify applicants before use, (2) obtain consent, (3) not share footage with third parties, (4) destroy footage within 30 days on request. Annual independent bias audit required for AI scoring.", biasConsideration: "Annual independent bias audit is mandatory — employers cannot self-certify. Results must be disclosed to applicants on request.", genderConsideration: "Bias audit must test for gender-based disparities in interview scoring. Facial affect AI is particularly scrutinised under AIVIA.", complianceAction: "Implement consent flow before AI video interview. Commission annual third-party bias audit. Establish footage deletion process.", riskLevel: "High" },
      { category: "Employment Discrimination", clause: "Illinois Human Rights Act §2-102(A)", parameter: "AI Discrimination in Employment", pillars: ["ethics","governance"], description: "AI-driven employment decisions (hiring, promotion, termination, compensation) subject to full anti-discrimination obligations. Protected characteristics include race, sex, age, disability, and national origin.", biasConsideration: "Illinois Human Rights Commission can investigate AI employment systems as discrimination instruments — disparate impact burden shifts to employer.", genderConsideration: "Gender-based disparities in AI hiring outcomes trigger investigation risk. Statistical evidence of lower female scoring constitutes prima facie discrimination.", complianceAction: "Conduct disparate impact analysis on all AI employment tools. Document remediation of identified disparities. Maintain bias audit records for 3 years.", riskLevel: "Critical" },
    ],
  },
  // ─── CANADA ────────────────────────────────────────────────────────────────
  {
    id: "canada-aida",
    name: "Canada AIDA (Bill C-27)",
    geography: "Canada",
    type: "Regulation",
    countries: ["Canada"],
    yearReleased: 2022,
    summary: "Artificial Intelligence and Data Act — Part 3 of Canada's Digital Charter Implementation Act 2022 (Bill C-27). Establishes requirements for high-impact AI systems: mandatory risk assessments, transparency to affected individuals, human oversight, and anomaly response. ISED Minister has enforcement authority. Awaiting royal assent.",
    industries: ["All Sectors","Finance","Healthcare","Employment","Government"],
    latestUpdateDate: "2025-06-01",
    latestUpdateSummary: "Bill C-27 progressing through Parliament. AIDA companion regulations under consultation — to define 'high-impact system' thresholds. Canada AI Safety Institute established 2024. Timeline to royal assent uncertain — industry preparation recommended ahead of passage.",
    regulatingBody: "Minister of Innovation, Science and Economic Development (ISED)",
    color: { bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d", badge: "#dcfce7" },
    emoji: "🇨🇦",
    clauses: [
      { category: "High-Impact AI", clause: "AIDA §5–6", parameter: "Risk Assessment for High-Impact Systems", pillars: ["governance","risk"], description: "Operators of 'high-impact AI systems' must assess and mitigate risks of physical or psychological harm, property damage, and adverse effects on fundamental interests including equality rights.", biasConsideration: "Risk assessment must address impacts on protected groups — race, sex, disability, age, and national origin.", genderConsideration: "Gender equity impacts are a required component of high-impact AI risk assessment under companion regulations.", complianceAction: "Identify high-impact AI systems against ISED threshold guidance. Conduct risk assessment using AIDA template once regulations finalised.", riskLevel: "High" },
      { category: "Transparency", clause: "AIDA §7", parameter: "Notification to Affected Individuals", pillars: ["ethics","governance"], description: "Individuals significantly affected by a high-impact AI system decision must be notified that AI was used. Plain-language explanation required.", biasConsideration: "Notification requirement enables individual challenge of AI decisions — an equity safeguard.", genderConsideration: "Affected individuals have a right to know when AI influenced a decision — particularly in employment, credit, and public services.", complianceAction: "Design consumer-facing AI disclosure notice. Integrate into customer journey touchpoints for high-impact AI use cases.", riskLevel: "High" },
      { category: "Anomaly Response", clause: "AIDA §9–10", parameter: "Incident Reporting and Response", pillars: ["risk","governance"], description: "Operators must monitor high-impact AI for anomalies. Serious harm must be reported to the Minister. Systems causing harm must be taken offline until corrective action is documented.", biasConsideration: "Bias-induced harm (systematic adverse impact on protected groups) qualifies as a reportable anomaly.", genderConsideration: "Gender-based discriminatory outputs causing demonstrable harm trigger mandatory reporting and system suspension.", complianceAction: "Establish AI monitoring programme. Define anomaly thresholds. Create incident response playbook with Minister notification templates.", riskLevel: "High" },
    ],
  },
  // ─── UNITED KINGDOM ────────────────────────────────────────────────────────
  {
    id: "uk-ai-regulation",
    name: "UK AI Regulation",
    geography: "United Kingdom",
    type: "Framework",
    countries: ["United Kingdom"],
    yearReleased: 2023,
    summary: "The UK has adopted a principles-based, sector-led approach — no single UK AI Act. Five principles (safety, transparency, fairness, accountability, contestability) implemented by existing sector regulators (FCA, ICO, CQC, Ofcom). AI Safety Institute (AISI, now AI Security Institute) established 2023 for frontier AI evaluation. Pro-innovation stance maintained.",
    industries: ["All Sectors","Finance","Healthcare","Technology","Government"],
    latestUpdateDate: "2025-04-01",
    latestUpdateSummary: "UK AI Safety Institute renamed AI Security Institute 2025 — expanded remit. ICO published AI and data protection guidance 2024. FCA consulting on AI in financial services 2025. No UK AI Act expected — sector regulators remain primary enforcement route. AI Opportunities Action Plan published February 2025.",
    regulatingBody: "Sector regulators (FCA, ICO, CQC, Ofcom) + DSIT",
    color: { bg: "#fef3c7", border: "#fde68a", text: "#92400e", badge: "#fef3c7" },
    emoji: "🇬🇧",
    clauses: [
      { category: "ICO AI Guidance", clause: "ICO AI Guidance (2024)", parameter: "AI and Data Protection (GDPR)", pillars: ["privacy","governance"], description: "ICO confirms UK GDPR applies to AI — data minimisation in training, lawful basis for AI processing, fairness obligations, explainability under Article 22, and DPIA for high-risk AI processing.", biasConsideration: "ICO views AI systems with potential for discriminatory outcomes as inherently high-risk — DPIAs must address fairness and protected characteristics.", genderConsideration: "Gender data in AI training or inference requires explicit lawful basis and fairness assessment.", complianceAction: "Apply UK GDPR compliance to all AI systems processing UK personal data. Conduct DPIA for high-risk AI. Implement Article 22 safeguards for automated decisions.", riskLevel: "High" },
      { category: "FCA AI Framework", clause: "FCA AI Discussion Paper (2025)", parameter: "AI in Financial Services", pillars: ["governance","risk"], description: "FCA consulting on AI governance in financial services: model risk management, explainability of AI lending and insurance decisions, fairness to retail consumers, and SMCR accountability for AI outcomes.", biasConsideration: "Consumer Duty (in force 2023) already applies to AI outputs — firms must demonstrate fair outcomes for all consumer segments including vulnerable groups.", genderConsideration: "FCA expects evidence that AI financial services decisions do not systematically disadvantage women or other protected groups.", complianceAction: "Respond to FCA consultation. Extend model risk management to AI. Map AI decisions to SMCR senior manager accountability.", riskLevel: "High" },
      { category: "AI Safety / Security", clause: "AISI Evaluation Framework", parameter: "Frontier AI Safety Evaluation", pillars: ["risk","governance"], description: "UK AI Security Institute (formerly Safety Institute) conducts safety evaluations of frontier AI models — CBRN risks, cybersecurity misuse, misinformation. Voluntary engagement; expected to become mandatory.", biasConsideration: "Safety evaluations include demographic bias testing as a core component.", genderConsideration: "Gender-related harms (harassment, stereotype amplification) are explicit AISI evaluation categories.", complianceAction: "Engage with AISI voluntary evaluation programme. Review published evaluation reports for third-party models used.", riskLevel: "Medium" },
    ],
  },
  // ─── SINGAPORE ─────────────────────────────────────────────────────────────
  {
    id: "singapore-mas-ai",
    name: "Singapore MAS AI Governance",
    geography: "Asia-Pacific",
    type: "Framework",
    countries: ["Singapore"],
    yearReleased: 2019,
    summary: "MAS FEAT Principles (Fairness, Ethics, Accountability, Transparency) — the first major AI governance framework for financial services in Asia. Supported by Veritas Consortium (30+ financial institutions). Companion: Singapore Model AI Governance Framework (IMDA). Project MindForge (2024) added generative AI risk framework for financial institutions.",
    industries: ["Finance","Banking & Lending","Insurtech / Insurance","Technology"],
    latestUpdateDate: "2024-06-01",
    latestUpdateSummary: "Project MindForge published June 2024 — MAS-led framework for responsible GenAI in financial services. Covers hallucination risk, third-party model dependency, data leakage, prompt injection. Veritas Consortium v2.0 published quantitative fairness methodology for credit, insurance, and customer marketing AI.",
    regulatingBody: "Monetary Authority of Singapore (MAS) / IMDA",
    color: { bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d", badge: "#dcfce7" },
    emoji: "🇸🇬",
    clauses: [
      { category: "FEAT Principles", clause: "MAS FEAT (2019)", parameter: "Fairness, Ethics, Accountability, Transparency", pillars: ["ethics","governance"], description: "Four foundational principles for responsible AI in financial services: Fairness (no bias, explainable decisions), Ethics (human welfare priority), Accountability (clear AI ownership), Transparency (explainable to customers and regulators).", biasConsideration: "Fairness principle explicitly requires financial AI to not discriminate on protected characteristics including race, gender, religion, and national origin.", genderConsideration: "Gender-based disparities in financial AI decisions are directly addressed — MAS expects evidence of testing and remediation.", complianceAction: "Adopt FEAT self-assessment tool for each AI use case. Complete Veritas methodology assessment for credit/insurance/marketing AI.", riskLevel: "High" },
      { category: "Veritas Methodology", clause: "Veritas v2.0 (2023)", parameter: "Quantitative Fairness Metrics", pillars: ["ethics","risk"], description: "Prescriptive fairness metrics (demographic parity, equalised odds, calibration) with defined tolerance thresholds for credit risk, insurance underwriting, and customer marketing AI in Singapore.", biasConsideration: "Most operationally specific fairness guidance in Asia — disparity above threshold triggers documented remediation plan.", genderConsideration: "Gender disaggregation required for all Veritas metrics. Significant gender disparity triggers a documented remediation plan.", complianceAction: "Apply Veritas methodology to customer-facing financial AI. Disaggregate results by gender and protected characteristics.", riskLevel: "High" },
      { category: "GenAI Risk", clause: "Project MindForge (2024)", parameter: "Generative AI in Financial Services", pillars: ["risk","governance"], description: "MAS framework for managing GenAI risks: hallucination and factual accuracy, third-party model concentration risk, data leakage via prompts, prompt injection, and regulatory compliance of GenAI outputs.", biasConsideration: "Hallucination risks disproportionately affect underserved communities relying on AI-generated financial advice.", genderConsideration: "GenAI outputs in financial services must be tested for gender-biased recommendations.", complianceAction: "Implement MindForge risk controls for GenAI deployments. Red-team test for harmful outputs. Establish human review for GenAI customer advice.", riskLevel: "High" },
    ],
  },
  // ─── AUSTRALIA ─────────────────────────────────────────────────────────────
  {
    id: "australia-ai-framework",
    name: "Australia AI Ethics Framework",
    geography: "Asia-Pacific",
    type: "Framework",
    countries: ["Australia"],
    yearReleased: 2019,
    summary: "Australia's AI Ethics Principles (2019) — 8 principles: human wellbeing, human-centred values, fairness, privacy and security, reliability and safety, transparency and explainability, contestability, accountability. Non-binding for private sector but required for Australian government agencies. Mandatory AI Guardrails for high-risk settings proposed September 2024.",
    industries: ["Government","Finance","Healthcare","Technology","All Sectors"],
    latestUpdateDate: "2024-09-01",
    latestUpdateSummary: "10 Mandatory AI Guardrails for high-risk AI settings published for consultation September 2024 — expected to be finalised 2025. National AI Framework (NAIF) updated. OAIC published AI privacy guidance 2024 confirming Privacy Act obligations apply to AI training and inference.",
    regulatingBody: "Department of Industry, Science and Resources / OAIC",
    color: { bg: "#fff7ed", border: "#fed7aa", text: "#c2410c", badge: "#fff7ed" },
    emoji: "🇦🇺",
    clauses: [
      { category: "AI Ethics Principles", clause: "Australia AI Ethics Principles (2019)", parameter: "8 Core Principles", pillars: ["ethics","governance"], description: "Eight principles covering human wellbeing, fairness, privacy, reliability, transparency, contestability, and accountability. Government agencies must implement; private sector adoption strongly encouraged.", biasConsideration: "Principle 3 (Fairness) explicitly requires AI not create unfair discrimination. Testing against protected characteristics required.", genderConsideration: "Fairness principle requires gender bias testing. Human-centred values requires respecting the dignity and rights of all individuals.", complianceAction: "Map each AI system against the 8 principles. Government: document compliance. Private sector: voluntary self-assessment recommended as regulatory intent signal.", riskLevel: "Medium" },
      { category: "Mandatory Guardrails (High-Risk)", clause: "Mandatory AI Guardrails (2024)", parameter: "10 Mandatory Controls", pillars: ["governance","risk"], description: "Proposed mandatory guardrails for high-risk AI: accountability, risk assessment, data governance, testing and evaluation, human oversight, transparency, record-keeping, incident reporting, and stakeholder engagement.", biasConsideration: "Data governance and testing guardrails together mandate bias testing and diverse data sourcing for high-risk AI.", genderConsideration: "Testing and evaluation guardrail requires performance disaggregation by gender for high-risk AI decisions.", complianceAction: "Monitor final guardrail publication (expected 2025). Government agencies: prepare now. Private sector: use as governance baseline.", riskLevel: "High" },
      { category: "Privacy", clause: "OAIC AI Privacy Guidance (2024)", parameter: "Privacy Act Obligations for AI", pillars: ["privacy","governance"], description: "Privacy Act (1988) applies to AI: lawful basis for AI training on personal data, purpose limitation, data minimisation, right of access to AI decisions, and DPIAs recommended for high-risk AI.", biasConsideration: "Privacy Act fairness obligations apply to AI systems making or influencing decisions about individuals.", genderConsideration: "Sensitive information (including gender identity) in AI training requires heightened governance and explicit consent.", complianceAction: "Review AI data processing against 13 Australian Privacy Principles. Conduct DPIA for high-risk AI. Build personal data deletion capability.", riskLevel: "High" },
    ],
  },
  // ─── GAO ACCOUNTABILITY FRAMEWORK ──────────────────────────────────────────
  {
    id: "gao-ai-accountability",
    name: "GAO AI Accountability Framework",
    geography: "United States / International",
    type: "Framework",
    countries: ["United States"],
    yearReleased: 2021,
    summary: "GAO-21-519SP: An Accountability Framework for Federal Agencies and Other Entities. Defines four accountability practices for responsible AI: governance, data, performance, and monitoring. Published June 2021. Adopted across US federal agencies and widely referenced internationally as a practical AI accountability template.",
    industries: ["Government","Public Sector / Government","All Sectors"],
    latestUpdateDate: "2021-06-01",
    latestUpdateSummary: "Published June 2021. Adopted as baseline by multiple US federal agencies per OMB AI governance guidance. Referenced in Biden EO 13960 and subsequent guidance. Increasingly cited in international AI governance discussions as a practical accountability template for all organisations, not just government.",
    regulatingBody: "US Government Accountability Office (GAO)",
    color: { bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d", badge: "#dcfce7" },
    emoji: "🇺🇸",
    clauses: [
      { category: "Governance", clause: "GAO Practice 1", parameter: "Responsible Parties and Processes", pillars: ["governance","risk"], description: "Establish clear accountability structures: identify responsible parties, define AI deployment decision rights, create risk escalation processes, ensure board-level visibility of material AI risks.", biasConsideration: "Governance structures must include designated owners responsible for AI fairness outcomes — not just performance.", genderConsideration: "Board-level AI governance should include diverse perspectives to reduce systemic blind spots.", complianceAction: "Designate AI governance roles. Establish risk escalation path. Brief board on AI risk annually.", riskLevel: "High" },
      { category: "Data", clause: "GAO Practice 2", parameter: "Data Provenance and Quality", pillars: ["ethics","privacy"], description: "Document training data provenance, quality, and known limitations. Assess representativeness across demographic groups. Identify and mitigate bias in source data before model training.", biasConsideration: "Demographic representativeness assessment explicitly required — under-representation of groups in training data is a documented risk.", genderConsideration: "Gender representativeness in training data must be documented. Known gender bias must be disclosed in model documentation.", complianceAction: "Create data provenance records for each AI system. Document demographic coverage of training data. Flag known data quality issues in model card.", riskLevel: "High" },
      { category: "Performance", clause: "GAO Practice 3", parameter: "Testing and Evaluation", pillars: ["risk","ethics"], description: "Test AI performance across intended use cases AND vulnerable population sub-groups. Establish performance baselines. Document known failure modes. Conduct independent evaluation before high-stakes deployment.", biasConsideration: "Sub-group performance testing is explicitly required. Performance gaps between demographic groups must be documented and addressed.", genderConsideration: "Gender-disaggregated performance metrics are a required component of the GAO performance accountability practice.", complianceAction: "Run disaggregated performance tests before deployment. Establish baselines by sub-group. Document failure modes. Engage independent evaluator for high-stakes AI.", riskLevel: "High" },
      { category: "Monitoring", clause: "GAO Practice 4", parameter: "Ongoing Oversight", pillars: ["governance","risk"], description: "Establish ongoing monitoring of AI performance, fairness, and impact. Define triggers for review and decommissioning. Create feedback channels for affected individuals. Audit periodically.", biasConsideration: "Post-deployment monitoring must track bias metrics — bias can emerge or worsen as data distributions shift over time.", genderConsideration: "Monitor gender-disaggregated performance over time. Alert on statistically significant divergence from baseline.", complianceAction: "Set up post-deployment monitoring. Define fairness alert thresholds. Schedule annual AI audit. Build affected-individual feedback channel.", riskLevel: "High" },
    ],
  },
];

// ─── FRAMEWORK NAVIGATOR DATA ────────────────────────────────────────────────
const INDUSTRIES_NAV = [
  "Financial Services / Fintech",
  "Banking & Lending",
  "Insurtech / Insurance",
  "Healthtech / MedTech",
  "HR Technology",
  "Technology & SaaS",
  "Public Sector / Government",
  "Retail & E-commerce",
  "Manufacturing",
];
const GEOS_NAV = [
  "EU / Europe",
  "United States",
  "United Kingdom",
  "Canada",
  "Global / International",
  "Asia-Pacific",
  "Australia",
  "Singapore",
  "China",
  "South Korea",
];

const FRAMEWORK_HIGHLIGHTS: Record<string, string[]> = {
  "eu-ai-act":    ["Binding law — first in the world", "Risk tiers: Unacceptable → High → Limited → Minimal", "Fines up to €35M or 7% global turnover"],
  "nist-ai-rmf":  ["Voluntary but de-facto required in US regulated sectors", "4 functions: Govern · Map · Measure · Manage", "GenAI supplement AI 600-1 published 2024"],
  "nist-csf":     ["New GOVERN function explicitly covers AI security", "AI supply chain risk management (ID.SC)", "Mandatory for US federal agencies and contractors"],
  "iso-42001":    ["Only internationally certifiable AI governance standard", "Integrates with ISO 27001 and ISO 9001", "Clause 5 board-level leadership is the most common audit failure"],
  "fair":         ["Quantifies AI risk in financial terms — not qualitative ratings", "Outputs: expected annual loss ranges for board reporting", "Complements governance frameworks — answers 'how much to invest?'"],
  "aaia":         ["Structured AI audit methodology for internal audit teams", "Domain 3 covers algorithmic bias testing protocols", "Requires AI audit findings to reach board / audit committee"],
  "korea-ai-basic-act": ["In force January 2026 — first comprehensive AI law in Asia", "High-impact threshold: ≥10²⁶ FLOPs or 5 named sectors", "Extraterritorial — overseas AI affecting Korean market is in scope"],
  "china-anthropomorphic-ai": ["World's first AI companion regulation — effective July 2026", "Mandatory addiction detection and human crisis handover", "Prohibits virtual intimate services for minors under 14"],
  "us-take-it-down":          ["First US federal AI statute — signed May 2025, in force now", "48-hour takedown mandate for non-consensual deepfakes", "FTC civil + criminal enforcement: up to 3 years imprisonment"],
  "colorado-ai-act":          ["In force February 1, 2026 — first comprehensive US state AI law", "Algorithmic discrimination prohibition for high-risk AI decisions", "Annual impact assessment + consumer appeal rights mandatory"],
  "california-ai-regulation": ["SB 1047 vetoed Sep 2024 — CPPA automated decision-making rulemaking is active pathway", "AB 2013 training data transparency in force for generative AI", "CCPA AI consumer rights (opt-out, logic access, human review) expected 2025–2026"],
  "texas-ai-bill":            ["Progressing through Texas Legislature 2025 — mirrors Colorado AI Act", "AG enforcement + annual impact assessments proposed", "Monitor for passage: CO+TX coverage = significant US market exposure"],
  "illinois-ai-laws":         ["AIVIA (2020): mandatory consent + annual independent bias audit for AI video interviews", "Illinois Human Rights Act: AI employment discrimination = active liability", "SB 2185 (2025) expands to all AI-assisted employment decisions"],
  "canada-aida":              ["Part of Digital Charter Implementation Act 2022 — awaiting royal assent", "High-impact AI: mandatory risk assessment + consumer notification + anomaly reporting", "Canada AI Safety Institute established 2024 — prepare ahead of passage"],
  "uk-ai-regulation":         ["Principles-based, sector-led — no UK AI Act expected", "FCA, ICO, CQC, Ofcom each apply AI obligations in their sectors", "Consumer Duty (2023) + UK GDPR are the live AI obligations for financial services"],
  "singapore-mas-ai":         ["FEAT Principles: Fairness, Ethics, Accountability, Transparency", "Veritas Consortium v2.0: most prescriptive quantitative fairness metrics in Asia", "Project MindForge (2024): GenAI risk framework for MAS-regulated firms"],
  "australia-ai-framework":   ["8 AI Ethics Principles: government mandatory, private sector strongly encouraged", "10 mandatory guardrails for high-risk AI proposed 2024 — finalisation expected 2025", "OAIC confirms Privacy Act obligations apply to AI training and inference"],
  "gao-ai-accountability":    ["4 accountability practices: Governance · Data · Performance · Monitoring", "Sub-group performance testing explicitly required — not optional", "Baseline for US federal AI; widely adopted internationally as practical accountability template"],
};

// ─── REGULATORY RADAR METADATA ───────────────────────────────────────────────
const RADAR_META: Record<string, {
  status: "In Force" | "Upcoming" | "Proposed" | "Consultation";
  enforcementDate: string;
  nextDeadline?: string;
  severity: "Critical" | "High" | "Medium";
  keyWatch: string;
}> = {
  "eu-ai-act":               { status: "In Force",   enforcementDate: "2025-02-02", nextDeadline: "2027-12-02", severity: "Critical", keyWatch: "Prohibitions in force Feb 2025, GPAI rules Aug 2025, transparency Aug 2026. High-risk obligations deferred to Dec 2027 (Annex III) and Aug 2028 (Annex I)." },
  "nist-ai-rmf":             { status: "In Force",   enforcementDate: "2023-01-26", severity: "High",     keyWatch: "Cyber AI Profile draft (Dec 2025) extends obligations to AI cybersecurity. De-facto required by US sector regulators (OCC, CFPB, HHS)." },
  "nist-csf":                { status: "In Force",   enforcementDate: "2024-02-26", severity: "High",     keyWatch: "Mandatory for US federal agencies and contractors. GOVERN function now covers AI security and supply chain risk." },
  "iso-42001":               { status: "In Force",   enforcementDate: "2023-12-01", severity: "High",     keyWatch: "Only internationally certifiable AI governance standard. Increasingly required in enterprise procurement and regulatory submissions globally." },
  "fair":                    { status: "In Force",   enforcementDate: "2005-01-01", severity: "Medium",   keyWatch: "Adopted by financial and healthcare AI teams to translate AI risk into board-level financial terms. Supplements EU AI Act risk classification." },
  "aaia":                    { status: "In Force",   enforcementDate: "2024-03-01", severity: "High",     keyWatch: "Regulated sector boards expect independent AI audit assurance. CAAIA certification now includes EU AI Act and NIST RMF alignment." },
  "korea-ai-basic-act":      { status: "In Force",   enforcementDate: "2026-01-22", severity: "High",     keyWatch: "First comprehensive AI law in Asia. Extraterritorial — any AI affecting the Korean market is in scope. Guidance phase active; penalties follow." },
  "china-anthropomorphic-ai":{ status: "Upcoming",   enforcementDate: "2026-07-15", severity: "High",     keyWatch: "World's first AI companion regulation. Opt-in consent, addiction detection, and crisis human handover are engineering requirements — not policy." },
  "us-take-it-down":          { status: "In Force",   enforcementDate: "2025-05-19", severity: "Critical", keyWatch: "First US federal AI statute. 48-hour deepfake takedown SLA is live. First criminal conviction April 2026 confirms active enforcement." },
  "colorado-ai-act":          { status: "In Force",   enforcementDate: "2026-02-01", severity: "High",     keyWatch: "In force February 2026. First comprehensive US state AI law. Annual impact assessments + consumer appeal rights for high-risk AI. Colorado AG enforcement active." },
  "california-ai-regulation": { status: "In Force",   enforcementDate: "2024-09-01", nextDeadline: "2026-01-01", severity: "High", keyWatch: "AB 2013 training data transparency in force. CPPA automated decision-making rulemaking expected 2025–2026 — monitor for CCPA AI consumer rights obligations." },
  "texas-ai-bill":            { status: "Proposed",   enforcementDate: "2025-06-01", severity: "High",     keyWatch: "Progressing through Texas Legislature 2025. If passed, Colorado-equivalent obligations apply January 2026. Monitor quarterly." },
  "illinois-ai-laws":         { status: "In Force",   enforcementDate: "2020-01-01", severity: "High",     keyWatch: "AIVIA in force since 2020 — annual independent bias audit for AI video interviews is a live obligation. SB 2185 (2025) expands to all AI employment decisions." },
  "canada-aida":              { status: "Proposed",   enforcementDate: "2026-01-01", severity: "High",     keyWatch: "Bill C-27 awaiting royal assent. AIDA companion regulations under consultation. Prepare high-impact AI risk assessment framework ahead of passage." },
  "uk-ai-regulation":         { status: "In Force",   enforcementDate: "2023-03-01", severity: "High",     keyWatch: "No UK AI Act — ICO GDPR guidance and FCA consultation are active obligations. Consumer Duty (2023) applies to AI outputs. AI Security Institute expanding frontier AI evaluation." },
  "singapore-mas-ai":         { status: "In Force",   enforcementDate: "2019-11-01", severity: "High",     keyWatch: "Project MindForge (2024) adds GenAI risk governance for MAS-regulated firms. Veritas v2.0 quantitative fairness metrics expected for credit and insurance AI." },
  "australia-ai-framework":   { status: "In Force",   enforcementDate: "2019-11-01", nextDeadline: "2025-12-01", severity: "Medium", keyWatch: "Mandatory guardrails for high-risk AI proposed 2024 — finalisation expected 2025. Government agencies: immediate impact. Private sector: prepare voluntary compliance." },
  "gao-ai-accountability":    { status: "In Force",   enforcementDate: "2021-06-01", severity: "Medium",   keyWatch: "US federal agencies reference as baseline AI accountability framework. Sub-group performance testing requirement is frequently cited in AI audit findings globally." },
};

type NavLevel = "Required" | "Recommended" | "Advisory";
type NavRule = { geos: string[]; industries: string[]; level: NavLevel; reason: string };

const NAVIGATOR_RULES: Record<string, NavRule[]> = {
  "eu-ai-act": [
    { geos: ["EU / Europe"], industries: ["All"], level: "Required",
      reason: "Binding regulation — applies to all organisations deploying AI in the EU market regardless of where your company is headquartered." },
    { geos: ["United States","United Kingdom","Global / International"], industries: ["All"], level: "Recommended",
      reason: "Extra-territorial reach — if your AI outputs are used by EU residents or your product is sold into the EU market, you are in scope even if headquartered outside the EU." },
    { geos: ["Asia-Pacific"], industries: ["All"], level: "Advisory",
      reason: "Direct applicability requires EU market presence or EU-resident users. If your organisation has no EU exposure, the Act does not currently apply — but similar regional AI laws are emerging across APAC." },
  ],
  "nist-ai-rmf": [
    { geos: ["United States"], industries: ["Financial Services / Fintech","Banking & Lending","Insurtech / Insurance","Healthtech / MedTech","Public Sector / Government"], level: "Required",
      reason: "US sector regulators (OCC, SEC, CFPB, HHS) reference NIST AI RMF alignment in supervisory guidance — effectively required for regulated US entities." },
    { geos: ["United States"], industries: ["All"], level: "Recommended",
      reason: "Widely adopted US AI risk baseline — increasingly expected by enterprise clients, investors, and cyber insurers in all US sectors." },
    { geos: ["EU / Europe","United Kingdom","Global / International","Asia-Pacific"], industries: ["All"], level: "Advisory",
      reason: "A useful common risk language for international teams or US-connected operations, but not a primary regulatory requirement outside the United States." },
  ],
  "nist-csf": [
    { geos: ["United States"], industries: ["All"], level: "Required",
      reason: "US federal agencies and contractors are required to align. Widely adopted by US critical infrastructure, finance, and healthcare as the cybersecurity baseline." },
    { geos: ["EU / Europe","United Kingdom","Global / International","Asia-Pacific"], industries: ["All"], level: "Advisory",
      reason: "CSF 2.0 AI security extensions are globally relevant but not mandated outside the US — useful as a supplementary cybersecurity framework alongside local requirements such as NIS2 or ISO 27001." },
  ],
  "iso-42001": [
    { geos: ["All"], industries: ["All"], level: "Recommended",
      reason: "The only internationally certifiable AI governance standard — provides a verifiable credential for clients, regulators, and procurement processes in any geography." },
  ],
  "fair": [
    { geos: ["All"], industries: ["Financial Services / Fintech","Banking & Lending","Insurtech / Insurance","Healthtech / MedTech"], level: "Recommended",
      reason: "Quantitative risk methodology translates AI risk into financial terms — directly supports board risk reporting, regulatory submissions, and insurance underwriting." },
    { geos: ["All"], industries: ["Technology & SaaS","HR Technology","Public Sector / Government","Manufacturing","Retail & E-commerce"], level: "Advisory",
      reason: "Valuable for organisations with mature risk functions seeking to move beyond qualitative risk matrices to financially-grounded AI risk decisions." },
  ],
  "aaia": [
    { geos: ["All"], industries: ["Financial Services / Fintech","Banking & Lending","Insurtech / Insurance","Healthtech / MedTech","Public Sector / Government"], level: "Recommended",
      reason: "Regulated sectors increasingly require independent AI assurance to board level — AAIA provides the structured audit methodology to deliver it." },
    { geos: ["All"], industries: ["Technology & SaaS","HR Technology","Retail & E-commerce","Manufacturing"], level: "Advisory",
      reason: "Any organisation with an internal audit function should extend the audit charter to cover AI — AAIA provides the methodology to do so." },
  ],
  "korea-ai-basic-act": [
    { geos: ["South Korea","Asia-Pacific"], industries: ["All"], level: "Required",
      reason: "In force January 2026. Applies to all AI operators in or affecting the South Korean market — including overseas providers with Korean users." },
    { geos: ["EU / Europe","United States","United Kingdom","Global / International"], industries: ["Technology & SaaS","Healthcare","Finance"], level: "Recommended",
      reason: "Extraterritorial application means any organisation with South Korean users or market presence is in scope regardless of HQ location." },
  ],
  "china-anthropomorphic-ai": [
    { geos: ["China","Asia-Pacific"], industries: ["Technology & SaaS","Consumer Apps","Social Media"], level: "Required",
      reason: "Effective July 15, 2026. Applies to all providers offering AI emotional interaction or companion services within PRC territory — including foreign providers with Chinese users." },
    { geos: ["EU / Europe","United States","United Kingdom","Global / International"], industries: ["Technology & SaaS","Consumer Apps"], level: "Advisory",
      reason: "Directly applicable only to PRC market. However, similar companion AI regulations are emerging globally — this law establishes the likely compliance template." },
  ],
  "us-take-it-down": [
    { geos: ["United States"], industries: ["Technology & SaaS","Social Media","Consumer Apps","Entertainment","Media"], level: "Required",
      reason: "Federal law in force May 2025. Applies to all online platforms accessible in the US — 48-hour takedown obligation is immediate and FTC-enforced." },
    { geos: ["EU / Europe","United Kingdom","Global / International","Asia-Pacific"], industries: ["Technology & SaaS","Social Media","Consumer Apps"], level: "Recommended",
      reason: "Any global platform with US users is in scope. Similar deepfake legislation is being drafted in the EU and UK — early compliance builds a transferable framework." },
  ],
  "colorado-ai-act": [
    { geos: ["United States"], industries: ["Financial Services / Fintech","Banking & Lending","Healthcare","Employment","Education","Government"], level: "Required",
      reason: "In force February 2026. Any organisation deploying high-risk AI affecting Colorado residents is in scope — including out-of-state companies whose AI is used in Colorado." },
    { geos: ["United States"], industries: ["Technology & SaaS","HR Technology"], level: "Recommended",
      reason: "If your product is used in Colorado or you process data of Colorado residents in high-risk AI applications, compliance is required. Treat as leading indicator of multi-state obligations." },
  ],
  "california-ai-regulation": [
    { geos: ["United States"], industries: ["Technology & SaaS","Consumer Apps","Financial Services / Fintech","HR Technology"], level: "Required",
      reason: "AB 2013 training data transparency obligations in force. CPPA automated decision-making rules expected 2025–2026 — prepare consent and logic-access infrastructure for California users now." },
    { geos: ["EU / Europe","United Kingdom","Global / International"], industries: ["Technology & SaaS","Consumer Apps"], level: "Recommended",
      reason: "CPPA rulemaking may create GDPR-equivalent AI obligations for global platforms with California users. Monitor for extraterritorial impact." },
  ],
  "texas-ai-bill": [
    { geos: ["United States"], industries: ["Financial Services / Fintech","Banking & Lending","Healthcare","Employment","Education"], level: "Recommended",
      reason: "Bill progressing through Texas Legislature. If passed, Colorado-equivalent high-risk AI obligations apply in Texas. Combined CO+TX represents significant US market exposure." },
  ],
  "illinois-ai-laws": [
    { geos: ["United States"], industries: ["HR Technology","Employment","Technology & SaaS"], level: "Required",
      reason: "AIVIA in force since 2020 — any employer using AI video interview tools in Illinois must comply: consent, annual bias audit, footage deletion. Illinois Human Rights Act applies to all AI employment decisions." },
  ],
  "canada-aida": [
    { geos: ["Canada","Global / International"], industries: ["All"], level: "Recommended",
      reason: "Bill C-27 awaiting royal assent. High-impact AI obligations will apply to organisations operating in Canada. Begin risk assessment framework design before passage to avoid compressed timelines." },
  ],
  "uk-ai-regulation": [
    { geos: ["United Kingdom"], industries: ["Financial Services / Fintech","Banking & Lending","Insurtech / Insurance","Healthcare","Technology & SaaS"], level: "Required",
      reason: "ICO GDPR guidance and FCA consultation create active AI obligations for UK-regulated firms. Consumer Duty (2023) applies to AI outputs in retail financial services." },
    { geos: ["EU / Europe","Global / International"], industries: ["All"], level: "Advisory",
      reason: "UK principles-based approach useful reference but obligations attach to sector regulation, not a single AI law. GDPR equivalence maintained post-Brexit." },
  ],
  "singapore-mas-ai": [
    { geos: ["Singapore","Asia-Pacific"], industries: ["Financial Services / Fintech","Banking & Lending","Insurtech / Insurance"], level: "Required",
      reason: "MAS-regulated financial institutions must comply with FEAT principles. Veritas methodology is expected for credit, insurance, and marketing AI." },
    { geos: ["EU / Europe","United States","United Kingdom","Global / International"], industries: ["Financial Services / Fintech","Banking & Lending"], level: "Advisory",
      reason: "Veritas quantitative fairness methodology is the most operationally prescriptive in Asia — useful reference for any financial services AI team designing bias testing programmes." },
  ],
  "australia-ai-framework": [
    { geos: ["Australia","Asia-Pacific"], industries: ["Government","Public Sector / Government"], level: "Required",
      reason: "Australian government agencies must implement the 8 AI Ethics Principles and prepare for mandatory guardrails (high-risk AI settings) expected 2025." },
    { geos: ["Australia","Asia-Pacific"], industries: ["All"], level: "Recommended",
      reason: "Mandatory guardrails likely to extend to private sector safety-critical applications. Voluntary adoption now reduces compliance risk when finalised." },
    { geos: ["EU / Europe","United States","United Kingdom","Global / International"], industries: ["All"], level: "Advisory",
      reason: "Australia's 8 Ethics Principles align with international responsible AI standards — useful framework baseline for global organisations." },
  ],
  "gao-ai-accountability": [
    { geos: ["United States"], industries: ["Government","Public Sector / Government"], level: "Required",
      reason: "US federal agencies reference GAO framework as accountability baseline per OMB AI governance guidance. Inspectors general use it in AI audit findings." },
    { geos: ["All"], industries: ["All"], level: "Advisory",
      reason: "4-practice framework (Governance, Data, Performance, Monitoring) is a practical accountability structure applicable to any organisation — widely adopted beyond government." },
  ],
};

function getNavRelevance(policyId: string, industry: string, geo: string): { level: NavLevel; reason: string } | null {
  for (const rule of (NAVIGATOR_RULES[policyId] || [])) {
    const geoMatch  = rule.geos.includes("All") || rule.geos.includes(geo);
    const indMatch  = rule.industries.includes("All") || rule.industries.includes(industry);
    if (geoMatch && indMatch) return { level: rule.level, reason: rule.reason };
  }
  return null;
}

const NAV_LEVEL_CONFIG = {
  Required:    { bg: "#fef2f2", border: "#fecaca", text: "#dc2626", dot: "●", label: "Required" },
  Recommended: { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8", dot: "○", label: "Recommended" },
  Advisory:    { bg: "#f8fafc", border: "#e2e8f0", text: "#64748b", dot: "◎", label: "Advisory" },
};

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const PILLAR_LOOKUP = Object.fromEntries(PILLARS.map(p => [p.id, p]));
const RISK_COLORS = {
  Critical: { bg: "#fef2f2", text: "#dc2626", border: "#fecaca" },
  High:     { bg: "#fff7ed", text: "#c2410c", border: "#fed7aa" },
  Medium:   { bg: "#fefce8", text: "#a16207", border: "#fef08a" },
};

function exportToCSV(policies) {
  const rows = [
    ["Policy","Geography","Type","Countries","Year","Industries","Latest Update","Summary"],
    ...policies.map(p => [p.name, p.geography, p.type, p.countries.join("; "), p.yearReleased, p.industries.join("; "), p.latestUpdateDate, `"${p.summary.replace(/"/g,'""')}"`])
  ];
  const blob = new Blob([rows.map(r => r.join(",")).join("\n")], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ai-governance-policies.csv"; a.click();
}

function exportDetailToCSV(policy) {
  const rows = [
    ["Category","Clause","Parameter","Pillars","Description","Bias","Gender","Compliance Action","Risk"],
    ...policy.clauses.map(c => [c.category, c.clause, c.parameter, c.pillars.join("; "), `"${c.description.replace(/"/g,'""')}"`, `"${c.biasConsideration.replace(/"/g,'""')}"`, `"${c.genderConsideration.replace(/"/g,'""')}"`, `"${c.complianceAction.replace(/"/g,'""')}"`, c.riskLevel])
  ];
  const blob = new Blob([rows.map(r => r.join(",")).join("\n")], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${policy.id}-detail.csv`; a.click();
}

// ─── EXCEL EXPORT ─────────────────────────────────────────────────────────────
function exportDiscoveryToExcel(policy, guide, clientName = "", industry = "") {
  const wb = XLSX.utils.book_new();
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const clientLabel = clientName || "[Client Name]";
  const industryLabel = industry || "[Industry]";

  // ── 1. COVER ──────────────────────────────────────────────────────────────
  const coverData = [
    ["AI GOVERNANCE CLIENT DISCOVERY DOCUMENT"],
    [],
    ["Client", clientLabel],
    ["Industry", industryLabel],
    ["Policy", policy.name],
    ["Policy Type", policy.type],
    ["Geography", policy.geography],
    ["Document Date", today],
    ["Prepared by", "pretzelslab"],
    ["Status", "Draft — In Progress"],
    [],
    ["ABOUT THIS POLICY"],
    [guide.intro],
    [],
    ["KEY COMPLIANCE DEADLINES"],
    ["Date", "Requirement"],
    ...(guide.complianceDeadlines || []).map(d => [d.date, d.requirement]),
    [],
    ["DOCUMENT STRUCTURE — COMPLETE IN ORDER"],
    ["Sheet", "Purpose"],
    ["1. Cover", "Policy overview and deadlines (this sheet)"],
    ["2. Business Case", "Why pursue compliance — risk, cost, and strategic rationale"],
    ["3. Scope & AI Register", "Which AI systems and business units are in scope"],
    ["4. Stakeholder Map", "Who to interview, when, and what they own"],
    ["5. Discovery", "Question-by-question gap assessment with status and notes"],
    ["6. Evidence Tracker", "Documents reviewed and evidence collected"],
    ["7. Risk Register", "Consolidated risk log from discovery findings"],
    ["8. Assessment Summary", "Maturity ratings, gaps, and priority actions per area"],
    ["9. Roadmap", "Prioritised actions across 0-30d / 30-90d / 90d+ horizons"],
    ["10. Executive Summary", "Board-ready findings summary and recommendations"],
  ];
  const coverWs = XLSX.utils.aoa_to_sheet(coverData);
  coverWs["!cols"] = [{ wch: 24 }, { wch: 90 }];
  XLSX.utils.book_append_sheet(wb, coverWs, "Cover");

  // ── 2. BUSINESS CASE ──────────────────────────────────────────────────────
  const bcData = [
    ["BUSINESS CASE FOR COMPLIANCE"],
    ["Client:", clientLabel, "", "Policy:", policy.name],
    [],
    ["SECTION A — STRATEGIC CONTEXT"],
    ["Field", "Response"],
    ["Problem Statement", "What specific AI risk or compliance challenge is the client facing?"],
    ["Strategic Driver", "Regulation / Client demand / Board mandate / Competitive pressure / Incident"],
    ["Compliance Deadline", "What is the most urgent deadline and what does it require?"],
    ["AI Systems in Scope", "Which AI systems or use cases are affected?"],
    [],
    ["SECTION B — INDUSTRY USE CASES (Sample scenarios by industry)"],
    ["Industry", "Sample AI Use Cases typically in scope"],
    ["Financial Services / Fintech", "Credit scoring · KYC/AML automation · Fraud detection · Algorithmic trading · Robo-advisory · Loan underwriting"],
    ["Banking & Lending", "Mortgage approval AI · Customer risk scoring · Collections prediction · Anti-money laundering screening"],
    ["Insurtech", "Claims processing automation · Underwriting risk models · Fraud detection · Premium pricing AI"],
    ["Wealth Management", "Portfolio recommendation engines · Client risk profiling · Automated rebalancing"],
    ["Healthtech / EHR", "Clinical decision support · Diagnostic imaging AI · Patient risk stratification · Prior auth automation"],
    ["Digital Health / Telehealth", "Symptom checkers · Mental health chatbots · Remote monitoring alerts · Care pathway AI"],
    ["Medical Devices", "AI-assisted diagnostics · Surgical robotics · Wearable health AI · Drug discovery"],
    ["Technology & SaaS", "AI-powered features in products · LLM integrations · Recommendation engines · Automated customer service"],
    ["Public Sector", "Benefits eligibility determination · Predictive policing · Social care risk scoring · Document processing AI"],
    ["Retail & E-commerce", "Dynamic pricing AI · Personalisation engines · Demand forecasting · Returns fraud detection"],
    ["HR Technology", "CV screening AI · Interview scoring · Employee performance prediction · Workforce planning"],
    [],
    ["SECTION C — COST / BENEFIT ANALYSIS"],
    ["Field", "Response", "Notes"],
    ["Cost of Non-Compliance", "", "Regulatory fines, reputational damage, operational disruption"],
    ["Maximum Regulatory Fine", policy.type === "Regulation" ? "See compliance deadlines above" : "Not applicable — voluntary framework", ""],
    ["Reputational Risk if AI harm occurs", "", "Brand damage, client loss, press exposure"],
    ["Cost of Compliance", "", "Estimated investment to meet requirements"],
    ["Strategic Benefit", "", "Client trust, competitive differentiation, market access"],
    ["Insurance Impact", "", "Effect on AI/cyber insurance premiums and coverage"],
    ["Expected ROI Timeline", "", "When does compliance investment pay back?"],
    [],
    ["SECTION D — DECISION & SPONSORSHIP"],
    ["Field", "Response"],
    ["Executive Sponsor", "Name / Title of senior decision maker"],
    ["Budget Holder", "Name / Title"],
    ["Board Awareness", "Has the board discussed this compliance requirement?"],
    ["Decision Timeline", "When does the organisation need to decide on an engagement?"],
    ["Preferred Delivery Model", "Internal programme / External consultant / Hybrid"],
  ];
  const bcWs = XLSX.utils.aoa_to_sheet(bcData);
  bcWs["!cols"] = [{ wch: 32 }, { wch: 60 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, bcWs, "Business Case");

  // ── 3. SCOPE & AI REGISTER ────────────────────────────────────────────────
  const scopeHeaders = ["AI System / Use Case", "Business Unit", "System Owner", "Vendor / Provider", "In-house or 3rd Party", "Risk Tier", "Data Types Used", "Affected Populations", "Deployment Status", "In Scope for This Assessment?"];
  const scopeRows = [
    ["[Example: Credit Scoring Model]", "[Risk]", "[Name]", "[Internal / Vendor name]", "3rd Party", "High", "Financial data, Demographics", "Retail loan applicants", "Live in production", "Yes"],
    ["[Example: CV Screening AI]", "[HR]", "[Name]", "", "In-house", "High", "CV text, Photos (if any)", "Job applicants", "Pilot", "Yes"],
    ...Array(8).fill(["", "", "", "", "", "", "", "", "", ""]),
  ];
  const scopeWs = XLSX.utils.aoa_to_sheet([scopeHeaders, ...scopeRows]);
  scopeWs["!cols"] = [{ wch: 30 }, { wch: 20 }, { wch: 20 }, { wch: 22 }, { wch: 16 }, { wch: 12 }, { wch: 28 }, { wch: 28 }, { wch: 20 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, scopeWs, "Scope & AI Register");

  // ── 4. STAKEHOLDER MAP ────────────────────────────────────────────────────
  const shHeaders = ["Stakeholder Name", "Role / Title", "Department", "Pillar(s) Relevant", "Interview Scheduled?", "Interview Date", "Key Questions for This Person", "Availability / Notes"];
  const shRows = [
    ["", "CTO / VP Engineering", "Technology", "Governance, Risk", "", "", "AI system inventory, technical controls, model documentation", ""],
    ["", "Chief Risk Officer / CRO", "Risk", "Risk, Governance", "", "", "Risk appetite, AI risk register, incident response", ""],
    ["", "General Counsel / Legal", "Legal", "Governance, Ethics", "", "", "Prohibited use review, regulatory obligations, FRIA", ""],
    ["", "DPO / Privacy Lead", "Legal / Compliance", "Privacy", "", "", "Training data, DPIA/AIIA, data minimisation", ""],
    ["", "Head of Data Science / ML", "Technology", "Ethics, Privacy", "", "", "Model training, bias testing, fairness metrics", ""],
    ["", "Head of Product", "Product", "Governance, Ethics", "", "", "AI features, user-facing AI, human oversight", ""],
    ["", "CISO / Head of Security", "Security", "Risk", "", "", "Model security, data security, supply chain risk", ""],
    ["", "Chief Audit Executive", "Audit", "Governance, Risk", "", "", "Audit charter, AI audit capability, board reporting", ""],
    ["", "HR Director", "HR", "Ethics", "", "", "AI use in hiring, performance review, workforce planning", ""],
    ...Array(5).fill(["", "", "", "", "", "", "", ""]),
  ];
  const shWs = XLSX.utils.aoa_to_sheet([shHeaders, ...shRows]);
  shWs["!cols"] = [{ wch: 22 }, { wch: 26 }, { wch: 18 }, { wch: 22 }, { wch: 16 }, { wch: 16 }, { wch: 50 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, shWs, "Stakeholder Map");

  // ── 5. DISCOVERY (questions) ───────────────────────────────────────────────
  const headers = ["Discovery Area", "Regulatory Ref", "Priority", "Effort", "Pillar", "Stakeholder", "Q#", "Discovery Question", "Current Status", "Documentation Exists?", "Notes / Evidence", "Risk if Not Addressed", "Evidence to Collect", "Maturity — Not Started", "Maturity — Developing", "Maturity — Defined", "Maturity — Optimised"];
  const rows = [];
  guide.areas.forEach(area => {
    area.questions.forEach((q, qi) => {
      rows.push([
        area.area, area.regulatoryRef || "", area.priority || "", area.effort || "",
        area.pillar, area.stakeholder, qi + 1, q,
        "Not Started", "", "",
        area.riskIfNotAddressed || "", area.evidenceToCollect.join("\n"),
        area.maturityIndicators.notStarted, area.maturityIndicators.developing,
        area.maturityIndicators.defined, area.maturityIndicators.optimised,
      ]);
    });
  });
  const discoveryWs = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  discoveryWs["!cols"] = [
    { wch: 32 }, { wch: 28 }, { wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 28 }, { wch: 4 }, { wch: 60 },
    { wch: 14 }, { wch: 18 }, { wch: 36 }, { wch: 48 }, { wch: 36 }, { wch: 28 }, { wch: 28 }, { wch: 28 }, { wch: 28 }
  ];
  if (!discoveryWs["!dataValidation"]) discoveryWs["!dataValidation"] = [];
  rows.forEach((_, ri) => {
    discoveryWs["!dataValidation"].push({ sqref: `I${ri + 2}`, type: "list", formula1: '"Not Started,In Progress,Complete"', showDropDown: false });
    discoveryWs["!dataValidation"].push({ sqref: `J${ri + 2}`, type: "list", formula1: '"Yes,No,Partial"', showDropDown: false });
  });
  XLSX.utils.book_append_sheet(wb, discoveryWs, "Discovery");

  // ── 6. EVIDENCE TRACKER ───────────────────────────────────────────────────
  const evHeaders = ["Document / Artefact", "Expected Under", "Provided By", "Date Received", "Reviewed?", "Location / Reference", "Notes / Gaps Observed"];
  const evRows = [
    ["AI system inventory / register", "AI System Inventory & Risk Classification", "", "", "No", "", ""],
    ["Board-approved AI risk policy", "Governance / GOVERN areas", "", "", "No", "", ""],
    ["Risk classification methodology", "AI System Inventory & Risk Classification", "", "", "No", "", ""],
    ["Training data documentation / datasheets", "Training Data areas", "", "", "No", "", ""],
    ["Bias examination reports", "Training Data areas", "", "", "No", "", ""],
    ["Conformity assessment reports", "High-Risk AI areas", "", "", "No", "", ""],
    ["FRIA / AIIA documents", "Impact Assessment areas", "", "", "No", "", ""],
    ["Audit logs / override records", "Human Oversight areas", "", "", "No", "", ""],
    ["Incident response procedures", "Risk Management areas", "", "", "No", "", ""],
    ["Internal audit AI charter", "Audit areas", "", "", "No", "", ""],
    ...Array(10).fill(["", "", "", "", "No", "", ""]),
  ];
  const evWs = XLSX.utils.aoa_to_sheet([evHeaders, ...evRows]);
  evWs["!cols"] = [{ wch: 40 }, { wch: 36 }, { wch: 20 }, { wch: 14 }, { wch: 12 }, { wch: 30 }, { wch: 44 }];
  XLSX.utils.book_append_sheet(wb, evWs, "Evidence Tracker");

  // ── 7. RISK REGISTER ──────────────────────────────────────────────────────
  const rrHeaders = ["Risk ID", "Discovery Area", "Risk Description", "Root Cause", "Likelihood (1-5)", "Impact (1-5)", "Risk Score", "Priority", "Treatment", "Control Owner", "Target Date", "Status", "Residual Risk Notes"];
  const rrRows = guide.areas.map((area, i) => [
    `R${String(i + 1).padStart(3, "0")}`,
    area.area,
    area.riskIfNotAddressed || "",
    "",
    "", "", "",
    area.priority || "",
    "", "", "", "Open", ""
  ]);
  const rrWs = XLSX.utils.aoa_to_sheet([rrHeaders, ...rrRows]);
  rrWs["!cols"] = [{ wch: 10 }, { wch: 32 }, { wch: 50 }, { wch: 30 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 30 }, { wch: 22 }, { wch: 14 }, { wch: 12 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, rrWs, "Risk Register");

  // ── 8. ASSESSMENT SUMMARY ─────────────────────────────────────────────────
  const summaryHeaders = ["Discovery Area", "Pillar", "Stakeholder", "Maturity Rating", "Key Gaps Identified", "Priority Actions", "Owner", "Target Date"];
  const summaryRows = guide.areas.map(area => [area.area, area.pillar, area.stakeholder, "Not Started", "", "", "", ""]);
  const summaryWs = XLSX.utils.aoa_to_sheet([summaryHeaders, ...summaryRows]);
  summaryWs["!cols"] = [{ wch: 32 }, { wch: 14 }, { wch: 28 }, { wch: 18 }, { wch: 40 }, { wch: 40 }, { wch: 20 }, { wch: 14 }];
  summaryRows.forEach((_, ri) => {
    if (!summaryWs["!dataValidation"]) summaryWs["!dataValidation"] = [];
    summaryWs["!dataValidation"].push({ sqref: `D${ri + 2}`, type: "list", formula1: '"Not Started,Developing,Defined,Optimised"', showDropDown: false });
  });
  XLSX.utils.book_append_sheet(wb, summaryWs, "Assessment Summary");

  // ── 9. ROADMAP ────────────────────────────────────────────────────────────
  const rmHeaders = ["Horizon", "Action", "Discovery Area", "Priority", "Effort", "Owner", "Dependencies", "Target Date", "Status", "Notes"];
  const rmData = [
    ["0–30 days (Immediate / Quick Wins)", "Example: Complete AI system inventory", "", "High", "Low", "", "", "", "Not Started", ""],
    ["0–30 days (Immediate / Quick Wins)", "Example: Legal review of prohibited AI uses (Art. 5)", "", "High", "Low", "", "", "", "Not Started", ""],
    ["0–30 days (Immediate / Quick Wins)", "", "", "", "", "", "", "", "", ""],
    ["30–90 days (Short-term)", "Example: Conduct conformity assessment for high-risk AI", "", "High", "High", "", "AI inventory complete", "", "Not Started", ""],
    ["30–90 days (Short-term)", "Example: Implement bias testing on training datasets", "", "High", "High", "", "", "", "Not Started", ""],
    ["30–90 days (Short-term)", "", "", "", "", "", "", "", "", ""],
    ["90+ days (Strategic)", "Example: Achieve ISO 42001 certification", "", "Medium", "High", "", "All Clause 4–8 gaps addressed", "", "Not Started", ""],
    ["90+ days (Strategic)", "Example: Build ongoing AI audit programme", "", "Medium", "Medium", "", "", "", "Not Started", ""],
    ["90+ days (Strategic)", "", "", "", "", "", "", "", "", ""],
  ];
  const rmWs = XLSX.utils.aoa_to_sheet([rmHeaders, ...rmData]);
  rmWs["!cols"] = [{ wch: 28 }, { wch: 50 }, { wch: 30 }, { wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 30 }, { wch: 14 }, { wch: 14 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, rmWs, "Roadmap");

  // ── 10. EXECUTIVE SUMMARY ─────────────────────────────────────────────────
  const esData = [
    ["EXECUTIVE SUMMARY — AI GOVERNANCE DISCOVERY FINDINGS"],
    [],
    ["Client", clientLabel, "", "Policy", policy.name],
    ["Industry", industryLabel, "", "Assessment Date", today],
    ["Prepared by", "pretzelslab", "", "Status", "Draft"],
    [],
    ["OVERALL READINESS"],
    ["Overall Maturity Rating", "", "(Not Started / Developing / Defined / Optimised)"],
    ["% Discovery Areas Complete", ""],
    ["% Questions Answered", ""],
    [],
    ["KEY FINDINGS"],
    ["Finding 1 — Strengths", "What is already in place and working"],
    ["Finding 2 — Critical Gaps", "The most urgent gaps requiring immediate action"],
    ["Finding 3 — Systemic Issues", "Underlying structural or cultural issues observed"],
    [],
    ["TOP 3 RISKS (from Risk Register)"],
    ["#", "Risk", "Impact", "Likelihood", "Recommended Treatment"],
    ["1", "", "", "", ""],
    ["2", "", "", "", ""],
    ["3", "", "", "", ""],
    [],
    ["RECOMMENDED NEXT STEPS"],
    ["Immediate (0–30 days)", ""],
    ["Short-term (30–90 days)", ""],
    ["Strategic (90+ days)", ""],
    [],
    ["ENGAGEMENT RECOMMENDATION"],
    ["Proposed Engagement", ""],
    ["Estimated Duration", ""],
    ["Key Deliverables", ""],
    ["Indicative Investment", ""],
    ["Expected Outcome", ""],
    [],
    ["NOTES FOR BOARD / AUDIT COMMITTEE"],
    [""],
    [],
    ["Prepared by: pretzelslab · " + today + " · Confidential — for discussion purposes only"],
  ];
  const esWs = XLSX.utils.aoa_to_sheet(esData);
  esWs["!cols"] = [{ wch: 30 }, { wch: 60 }, { wch: 4 }, { wch: 24 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, esWs, "Executive Summary");

  const policyTag = policy.name.replace(/\s+/g, "").replace(/[^a-zA-Z0-9]/g, "");
  const clientTag = clientName ? clientName.trim().replace(/\s+/g, "_") : "Client";
  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${policyTag}_${clientTag}_${dateTag}.xlsx`);
}

// ─── PARSE UPLOADED DISCOVERY EXCEL → SOLUTION DOC ────────────────────────────
function parseDiscoveryExcel(file, policy, guide, onResult) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const wb = XLSX.read(e.target.result, { type: "array" });
    const ws = wb.Sheets["Discovery"];
    if (!ws) { onResult({ error: "Could not find 'Discovery' sheet in uploaded file." }); return; }
    const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });

    // Group by area
    const areaMap = {};
    rows.forEach(row => {
      const area = row["Discovery Area"] || "";
      if (!areaMap[area]) areaMap[area] = { pillar: row["Pillar"], stakeholder: row["Stakeholder"], questions: [] };
      areaMap[area].questions.push({ q: row["Discovery Question"], status: row["Current Status"] || "Not Started", notes: row["Notes / Evidence"] || "", priority: row["Priority"] || "", effort: row["Effort"] || "" });
    });

    // Parse summary sheet
    const sumWs = wb.Sheets["Assessment Summary"];
    const summaryRows = sumWs ? XLSX.utils.sheet_to_json(sumWs, { defval: "" }) : [];
    const summaryMap = {};
    summaryRows.forEach(r => { summaryMap[r["Discovery Area"]] = { maturity: r["Maturity Rating"], gaps: r["Key Gaps Identified"], actions: r["Priority Actions"], owner: r["Owner"], targetDate: r["Target Date"] }; });

    onResult({ areaMap, summaryMap, policy, guide });
  };
  reader.readAsArrayBuffer(file);
}

// ─── PILLAR BADGE ────────────────────────────────────────────────────────────
const RISK_TOOLTIPS = {
  Critical: "Immediate regulatory, safety, or fundamental rights violation risk. Requires urgent action — typically within 30 days or prior to any deployment.",
  High:     "Significant risk of harm, regulatory breach, or operational failure. Must be addressed in the short term, typically within 30–90 days.",
  Medium:   "Moderate risk requiring planned mitigation. Address within 90–180 days as part of your compliance roadmap.",
};

function PillarBadge({ pillarId }) {
  const p = PILLAR_LOOKUP[pillarId];
  if (!p) return null;
  const tipText = `${p.label}: ${p.definition}`;
  return (
    <Tip text={tipText} width={260}>
      <span style={{ background: p.color.badge, color: p.color.text, border: `1px solid ${p.color.border}`, borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 600, whiteSpace: "nowrap", cursor: "help" }}>
        {p.emoji} {p.label}
      </span>
    </Tip>
  );
}

function RiskBadge({ level }) {
  const c = RISK_COLORS[level] || RISK_COLORS.Medium;
  const tip = RISK_TOOLTIPS[level] || "";
  return (
    <Tip text={tip} width={260}>
      <span style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}`, borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 600, cursor: "help" }}>{level}</span>
    </Tip>
  );
}

// ─── SOLUTION DOCUMENT ────────────────────────────────────────────────────────
function SolutionDoc({ result, onBack }) {
  const { areaMap, summaryMap, policy, guide } = result;
  const STATUS_COLOR = { "Complete": "#15803d", "In Progress": "#a16207", "Not Started": "#dc2626" };
  const STATUS_BG = { "Complete": "#f0fdf4", "In Progress": "#fefce8", "Not Started": "#fef2f2" };

  const allQs = Object.entries(areaMap).flatMap(([area, data]: [string, any]) => (data as any).questions.map((q: any) => ({ ...q, area })));
  const complete = allQs.filter(q => q.status === "Complete").length;
  const inProgress = allQs.filter(q => q.status === "In Progress").length;
  const notStarted = allQs.filter(q => q.status === "Not Started").length;
  const pct = Math.round((complete / allQs.length) * 100);

  return (
    <div style={{ minHeight: "100vh", background: "#fff", fontFamily: "'Inter','Segoe UI',sans-serif" }}>
      <div className="no-print" style={{ position: "sticky", top: 57, zIndex: 1000, background: "#0f172a", padding: "14px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <button onClick={onBack} style={{ color: "#a5b4fc", background: "none", border: "1px solid #334155", borderRadius: 8, padding: "6px 14px", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>← Back to Discovery</button>
        <button onClick={() => window.print()} style={{ background: "#6366f1", color: "#fff", border: "none", borderRadius: 8, padding: "8px 18px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>Print / Save as PDF</button>
      </div>

      <div style={{ maxWidth: 860, margin: "0 auto", padding: "40px 32px" }}>
        {/* Header */}
        <div style={{ borderBottom: "3px solid #0f172a", paddingBottom: 24, marginBottom: 32 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>Governance Solution Document</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <span style={{ fontSize: 32 }}>{policy.emoji}</span>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: "#0f172a" }}>{policy.name} — Readiness Report</h1>
          </div>
          <div style={{ fontSize: 13, color: "#64748b" }}>Generated from completed discovery · {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</div>
        </div>

        {/* Readiness summary */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 32 }}>
          {[
            { label: "Overall Readiness", value: `${pct}%`, color: pct >= 70 ? "#15803d" : pct >= 40 ? "#a16207" : "#dc2626", bg: pct >= 70 ? "#f0fdf4" : pct >= 40 ? "#fefce8" : "#fef2f2" },
            { label: "Complete", value: complete, color: "#15803d", bg: "#f0fdf4" },
            { label: "In Progress", value: inProgress, color: "#a16207", bg: "#fefce8" },
            { label: "Not Started", value: notStarted, color: "#dc2626", bg: "#fef2f2" },
          ].map(s => (
            <div key={s.label} style={{ background: s.bg, borderRadius: 10, padding: "14px 16px", textAlign: "center" }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Per-area breakdown */}
        {Object.entries(areaMap).map(([area, data]: [string, any], ai) => {
          const sum = summaryMap[area] || {};
          const areaComplete = (data as any).questions.filter((q: any) => q.status === "Complete").length;
          const areaTotal = (data as any).questions.length;
          const pillar = PILLAR_LOOKUP[(data as any).pillar];
          return (
            <div key={ai} style={{ marginBottom: 32, pageBreakInside: "avoid" }}>
              <div style={{ background: pillar?.color.bg || "#f8fafc", border: `1px solid ${pillar?.color.border || "#e2e8f0"}`, borderRadius: "10px 10px 0 0", padding: "12px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: pillar?.color.text || "#64748b", textTransform: "uppercase", letterSpacing: "0.06em" }}>{pillar?.emoji} {pillar?.label} · {(data as any).stakeholder}</div>
                  <h2 style={{ margin: "2px 0 0", fontSize: 14, fontWeight: 700, color: "#0f172a" }}>{area}</h2>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: areaComplete === areaTotal ? "#15803d" : areaComplete > 0 ? "#a16207" : "#dc2626" }}>{areaComplete}/{areaTotal}</div>
                  <div style={{ fontSize: 10, color: "#64748b" }}>complete</div>
                </div>
              </div>
              <div style={{ border: `1px solid ${pillar?.color.border || "#e2e8f0"}`, borderTop: "none", borderRadius: "0 0 10px 10px", overflow: "hidden" }}>
                {(data as any).questions.map((q: any, qi: number) => (
                  <div key={qi} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 12, padding: "10px 16px", borderTop: qi > 0 ? "1px solid #f1f5f9" : "none", background: qi % 2 === 0 ? "#fff" : "#fafafa", alignItems: "start" }}>
                    <div>
                      <div style={{ fontSize: 12, color: "#334155", lineHeight: 1.6 }}>{q.q}</div>
                      {q.notes && <div style={{ fontSize: 11, color: "#64748b", marginTop: 4, fontStyle: "italic" }}>Notes: {q.notes}</div>}
                    </div>
                    <span style={{ background: STATUS_BG[q.status] || "#f8fafc", color: STATUS_COLOR[q.status] || "#64748b", borderRadius: 6, padding: "3px 10px", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>{q.status}</span>
                  </div>
                ))}
                {/* Summary row if populated */}
                {(sum.maturity || sum.actions || sum.gaps) && (
                  <div style={{ padding: "12px 16px", background: "#f8fafc", borderTop: "1px solid #e2e8f0", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    {sum.maturity && <div><span style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Maturity Rating: </span><span style={{ fontSize: 12, color: "#334155", fontWeight: 600 }}>{sum.maturity}</span></div>}
                    {sum.gaps && <div><span style={{ fontSize: 10, fontWeight: 700, color: "#dc2626", textTransform: "uppercase" }}>Key Gaps: </span><span style={{ fontSize: 12, color: "#334155" }}>{sum.gaps}</span></div>}
                    {sum.actions && <div style={{ gridColumn: "1 / -1" }}><span style={{ fontSize: 10, fontWeight: 700, color: "#1d4ed8", textTransform: "uppercase" }}>Priority Actions: </span><span style={{ fontSize: 12, color: "#334155" }}>{sum.actions}</span></div>}
                    {(sum.owner || sum.targetDate) && <div style={{ gridColumn: "1 / -1", fontSize: 11, color: "#64748b" }}>Owner: {sum.owner || "—"}  ·  Target: {sum.targetDate || "—"}</div>}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Recommendations */}
        {notStarted > 0 && (
          <div style={{ marginBottom: 32, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, padding: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#dc2626", marginBottom: 12 }}>🔴 Priority Gaps — Not Started ({notStarted} items)</div>
            {Object.entries(areaMap).map(([area, data]: [string, any]) => {
              const gaps = (data as any).questions.filter((q: any) => q.status === "Not Started");
              if (!gaps.length) return null;
              return (
                <div key={area} style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a", marginBottom: 4 }}>{area}</div>
                  {gaps.map((q, i) => <div key={i} style={{ fontSize: 12, color: "#475569", paddingLeft: 12, marginBottom: 2 }}>• {q.q}</div>)}
                </div>
              );
            })}
          </div>
        )}

        <div style={{ marginTop: 40, paddingTop: 16, borderTop: "1px solid #e2e8f0", fontSize: 11, color: "#94a3b8", display: "flex", justifyContent: "space-between" }}>
          <span>{policy.name} Solution Document · pretzelslab · {new Date().getFullYear()}</span>
          <span>Confidential · For discussion purposes only</span>
        </div>
      </div>
    </div>
  );
}

// ─── IMPLEMENTATION GUIDE VIEW ───────────────────────────────────────────────
function PolicyGuide({ policy, onBack }) {
  const guide = IMPLEMENTATION_GUIDES[policy.id];
  const uploadRef = useRef(null);
  const [solutionResult, setSolutionResult] = useState(null);
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showClientModal, setShowClientModal] = useState(false);
  const [clientName, setClientName] = useState("");
  const [clientIndustry, setClientIndustry] = useState("");

  const INDUSTRIES = ["Financial Services / Fintech", "Banking & Lending", "Insurtech", "Wealth Management", "Healthtech / EHR", "Digital Health / Telehealth", "Medical Devices", "Technology & SaaS", "Public Sector", "Retail & E-commerce", "HR Technology", "Manufacturing", "Other"];

  if (!guide) return <div style={{ padding: 40, textAlign: "center", color: "#94a3b8" }}>No implementation guide available for this policy yet.</div>;
  if (solutionResult) return <SolutionDoc result={solutionResult} onBack={() => setSolutionResult(null)} />;

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError("");
    parseDiscoveryExcel(file, policy, guide, (result) => {
      setUploading(false);
      if (result.error) { setUploadError(result.error); return; }
      setSolutionResult(result);
    });
    e.target.value = "";
  };

  return (
    <div style={{ minHeight: "100vh", background: "#fff", fontFamily: "'Inter','Segoe UI',sans-serif" }}>
      {/* Print-hide nav */}
      <div className="no-print" style={{ position: "sticky", top: 57, zIndex: 1000, background: "#0f172a", padding: "14px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <button onClick={onBack} style={{ color: "#a5b4fc", background: "none", border: "1px solid #334155", borderRadius: 8, padding: "6px 14px", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
          ← Back
        </button>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          {!PREVIEW_MODE && <button onClick={() => setShowClientModal(true)} style={{ background: "#f0fdf4", color: "#166534", border: "1px solid #bbf7d0", borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
            ⬇ Download Excel
          </button>}
          {!PREVIEW_MODE && <label style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe", borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
            {uploading ? "Processing…" : "⬆ Upload Completed Discovery"}
            <input ref={uploadRef} type="file" accept=".xlsx,.xls" onChange={handleUpload} style={{ display: "none" }} />
          </label>}
          {!PREVIEW_MODE && <button onClick={() => window.print()} style={{ background: "#6366f1", color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
            Print / PDF
          </button>}
        </div>
      </div>
      {uploadError && (
        <div style={{ background: "#fef2f2", borderBottom: "1px solid #fecaca", padding: "10px 32px", fontSize: 13, color: "#dc2626" }}>
          ⚠ {uploadError}
        </div>
      )}

      {/* Client details modal */}
      {showClientModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.6)", backdropFilter: "blur(4px)", zIndex: 9000, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ background: "#fff", borderRadius: 16, padding: "36px 40px", maxWidth: 440, width: "100%", boxShadow: "0 20px 60px rgba(0,0,0,0.25)" }}>
            <h2 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700, color: "#0f172a" }}>Prepare Client Discovery</h2>
            <p style={{ margin: "0 0 24px", fontSize: 13, color: "#64748b" }}>Optional: add client details to brand the Excel document.</p>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Client Name</label>
              <input value={clientName} onChange={e => setClientName(e.target.value)} placeholder="e.g. Apex Capital Partners" style={{ width: "100%", padding: "10px 12px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box" }} />
            </div>
            <div style={{ marginBottom: 24 }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 6 }}>Industry</label>
              <select value={clientIndustry} onChange={e => setClientIndustry(e.target.value)} style={{ width: "100%", padding: "10px 12px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 13, background: "#fff", outline: "none", boxSizing: "border-box" }}>
                <option value="">Select industry…</option>
                {INDUSTRIES.map(ind => <option key={ind} value={ind}>{ind}</option>)}
              </select>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setShowClientModal(false)} style={{ flex: 1, background: "#f1f5f9", color: "#374151", border: "none", borderRadius: 8, padding: "11px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                Cancel
              </button>
              <button onClick={() => { exportDiscoveryToExcel(policy, guide, clientName, clientIndustry); setShowClientModal(false); }} style={{ flex: 2, background: "#15803d", color: "#fff", border: "none", borderRadius: 8, padding: "11px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                ⬇ Download Excel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document */}
      <div style={{ maxWidth: 860, margin: "0 auto", padding: "40px 32px" }}>

        {/* Cover */}
        <div style={{ borderBottom: "3px solid #0f172a", paddingBottom: 24, marginBottom: 32 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>Client Discovery Document</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <span style={{ fontSize: 32 }}>{policy.emoji}</span>
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: "#0f172a" }}>{policy.name}</h1>
          </div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, color: "#475569", marginBottom: 12 }}>
            <span><strong>Type:</strong> {policy.type}</span>
            <span><strong>Geography:</strong> {policy.geography}</span>
            <span><strong>Year:</strong> {policy.yearReleased}</span>
            <span><strong>Last Updated:</strong> {policy.latestUpdateDate}</span>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: "#475569", lineHeight: 1.7 }}>{guide.intro}</p>
        </div>

        {/* Compliance Deadlines */}
        {guide.complianceDeadlines?.length > 0 && (
          <div style={{ marginBottom: 32, background: "#fefce8", border: "1px solid #fef08a", borderRadius: 10, padding: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#a16207", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12 }}>Key Compliance Deadlines</div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <tbody>
                {guide.complianceDeadlines.map((d, i) => (
                  <tr key={i} style={{ borderTop: i > 0 ? "1px solid #fef08a" : "none" }}>
                    <td style={{ padding: "6px 12px 6px 0", fontSize: 12, fontWeight: 700, color: "#92400e", whiteSpace: "nowrap", width: 100 }}>{d.date}</td>
                    <td style={{ padding: "6px 0", fontSize: 13, color: "#334155" }}>{d.requirement}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Legend */}
        <div className="no-print" style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "12px 18px", marginBottom: 28, fontSize: 11 }}>
          <div style={{ fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>Legend — hover any badge for details</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 20 }}>
            <div>
              <div style={{ fontWeight: 600, color: "#0f172a", marginBottom: 4 }}>Priority</div>
              {[["High","#dc2626","#fef2f2","#fecaca","Urgent — regulatory or high-risk exposure"],["Medium","#a16207","#fefce8","#fef08a","Important — address after High items"],["Low","#15803d","#f0fdf4","#bbf7d0","Lower urgency"]].map(([p,c,bg,br,tip]) => (
                <span key={p} title={tip as string} style={{ display: "inline-block", marginRight: 6, background: bg as string, color: c as string, border: `1px solid ${br}`, borderRadius: 20, padding: "1px 8px", fontSize: 10, fontWeight: 700, cursor: "help" }}>▲ {p}</span>
              ))}
            </div>
            <div>
              <div style={{ fontWeight: 600, color: "#0f172a", marginBottom: 4 }}>Effort</div>
              {[["Quick Win","Days — limited resources needed"],["Medium Effort","Weeks — cross-functional coordination"],["Complex","Months — specialist expertise required"]].map(([e,tip]) => (
                <span key={e} title={tip as string} style={{ display: "inline-block", marginRight: 6, background: "#f8fafc", color: "#475569", border: "1px solid #e2e8f0", borderRadius: 20, padding: "1px 8px", fontSize: 10, fontWeight: 600, cursor: "help" }}>⏱ {e}</span>
              ))}
            </div>
            <div>
              <div style={{ fontWeight: 600, color: "#0f172a", marginBottom: 4 }}>Maturity Scale</div>
              {[["NS","Not Started","#dc2626"],["Dev","Developing","#a16207"],["Def","Defined","#1d4ed8"],["Opt","Optimised","#15803d"]].map(([short,full,color]) => (
                <span key={short} style={{ display: "inline-flex", alignItems: "center", gap: 4, marginRight: 10, fontSize: 10, color: color as string, fontWeight: 700 }}>
                  <span style={{ width: 20, height: 20, border: `1.5px solid ${color}`, borderRadius: 4, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 8, cursor: "help" }} title={full as string}>{short}</span>
                  = {full}
                </span>
              ))}
            </div>
            <div>
              <div style={{ fontWeight: 600, color: "#0f172a", marginBottom: 4 }}>Key Acronyms</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 12px", maxWidth: 560 }}>
                {[["FRIA","Fundamental Rights Impact Assessment"],["AIIA","AI System Impact Assessment"],["DPIA","Data Protection Impact Assessment"],["GPAI","General Purpose AI Model"],["DPO","Data Protection Officer"],["CISO","Chief Information Security Officer"],["CRO","Chief Risk Officer"],["GDPR","General Data Protection Regulation"],["RMF","Risk Management Framework"],["AIMS","AI Management System"],["CAE","Chief Audit Executive"],["SME","Subject Matter Expert"]].map(([abbr,full]) => (
                  <span key={abbr} title={full as string} style={{ fontSize: 10, color: "#475569", cursor: "help", whiteSpace: "nowrap" }}><strong>{abbr}</strong> — {full}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Discovery Areas */}
        {guide.areas.map((area, aIdx) => {
          const pillar = PILLAR_LOOKUP[area.pillar];
          return (
            <div key={aIdx} style={{ marginBottom: 36, pageBreakInside: "avoid" }}>
              {/* Area Header */}
              <div style={{ background: pillar?.color.bg || "#f8fafc", border: `1px solid ${pillar?.color.border || "#e2e8f0"}`, borderRadius: "10px 10px 0 0", padding: "12px 18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: pillar?.color.text || "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 2 }}>
                      {pillar?.emoji} {pillar?.label} · Discovery Area {aIdx + 1}
                    </div>
                    <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>{area.area}</h2>
                  </div>
                  <div style={{ textAlign: "right", fontSize: 11, color: "#64748b", flexShrink: 0, marginLeft: 16 }}>
                    <div style={{ fontWeight: 600 }}>Stakeholder</div>
                    <div>{area.stakeholder}</div>
                  </div>
                </div>
                {/* Priority / Effort / Risk row */}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {area.priority && (
                    <span
                      title={`Priority: ${area.priority === "High" ? "Urgent — address before other areas; regulatory or high-risk exposure" : area.priority === "Medium" ? "Important — address after High priority items" : "Lower urgency — address when High and Medium items are covered"}`}
                      style={{
                        background: area.priority === "High" ? "#fef2f2" : area.priority === "Medium" ? "#fefce8" : "#f0fdf4",
                        color: area.priority === "High" ? "#dc2626" : area.priority === "Medium" ? "#a16207" : "#15803d",
                        border: `1px solid ${area.priority === "High" ? "#fecaca" : area.priority === "Medium" ? "#fef08a" : "#bbf7d0"}`,
                        borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 700, cursor: "help"
                      }}>
                      ▲ {area.priority} Priority
                    </span>
                  )}
                  {area.effort && (
                    <span
                      title={`Effort: ${area.effort === "Low" ? "Quick Win — can typically be completed in days with limited resources" : area.effort === "Medium" ? "Medium Effort — weeks of work, cross-functional coordination required" : "Complex — months of sustained effort, specialist expertise needed"}`}
                      style={{ background: "#f8fafc", color: "#475569", border: "1px solid #e2e8f0", borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 600, cursor: "help" }}>
                      ⏱ {area.effort === "Low" ? "Quick Win" : area.effort === "Medium" ? "Medium Effort" : "Complex"} Effort
                    </span>
                  )}
                  {area.regulatoryRef && (
                    <span
                      title={`Regulatory Reference: The specific article, clause, or section of the framework this discovery area maps to`}
                      style={{ background: "#eef2ff", color: "#4338ca", border: "1px solid #c7d2fe", borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 600, cursor: "help" }}>
                      📎 {area.regulatoryRef}
                    </span>
                  )}
                  {area.dependencies?.length > 0 && (
                    <span
                      title={`Prerequisite areas: Complete these discovery areas first before addressing this one — findings from them directly inform this assessment`}
                      style={{ background: "#fff7ed", color: "#c2410c", border: "1px solid #fed7aa", borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 600, cursor: "help" }}>
                      🔗 Requires: {area.dependencies.join(", ")}
                    </span>
                  )}
                  {area.riskIfNotAddressed && (
                    <span title="Risk if not addressed: The likely consequence of leaving this area uncompleted" style={{ fontSize: 11, color: "#64748b", fontStyle: "italic", cursor: "help" }}>
                      ⚠ If not addressed: {area.riskIfNotAddressed}
                    </span>
                  )}
                </div>
              </div>

              {/* Discovery Questions */}
              <div style={{ border: `1px solid ${pillar?.color.border || "#e2e8f0"}`, borderTop: "none", borderRadius: "0 0 10px 10px", overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ background: "#f8fafc" }}>
                      <th style={{ padding: "8px 14px", fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "left", width: 32 }}>#</th>
                      <th style={{ padding: "8px 14px", fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "left" }}>Discovery Question</th>
                      <th style={{ padding: "8px 14px", fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "center", width: 110 }}>Current State</th>
                      <th style={{ padding: "8px 14px", fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "left", width: 180 }}>Notes / Evidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {area.questions.map((q, qIdx) => (
                      <tr key={qIdx} style={{ borderTop: "1px solid #f1f5f9", background: qIdx % 2 === 0 ? "#fff" : "#fafafa" }}>
                        <td style={{ padding: "10px 14px", fontSize: 12, color: "#94a3b8", fontWeight: 600 }}>{qIdx + 1}</td>
                        <td style={{ padding: "10px 14px", fontSize: 13, color: "#334155", lineHeight: 1.6 }}>{q}</td>
                        <td style={{ padding: "10px 14px", textAlign: "center" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                            {["Not Started", "In Progress", "Complete"].map(s => (
                              <label key={s} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "#475569", cursor: "default" }}>
                                <span style={{ width: 13, height: 13, border: "1.5px solid #cbd5e1", borderRadius: 3, display: "inline-block", flexShrink: 0 }} />
                                {s}
                              </label>
                            ))}
                          </div>
                        </td>
                        <td style={{ padding: "10px 14px", fontSize: 12, color: "#94a3b8", fontStyle: "italic", verticalAlign: "top" }}>
                          <div style={{ minHeight: 40, borderBottom: "1px solid #e2e8f0" }} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Evidence & Maturity */}
                <div style={{ padding: "14px 18px", background: "#f8fafc", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Evidence to Collect</div>
                    {area.evidenceToCollect.map((e, i) => (
                      <div key={i} style={{ display: "flex", gap: 6, alignItems: "flex-start", marginBottom: 4 }}>
                        <span style={{ color: "#22c55e", fontSize: 12, flexShrink: 0, marginTop: 1 }}>☐</span>
                        <span style={{ fontSize: 12, color: "#475569" }}>{e}</span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Maturity Indicators</div>
                    {Object.entries(area.maturityIndicators).map(([level, desc]) => {
                      const LEVEL_LABELS: Record<string, string> = { notStarted: "Not Started", developing: "Developing", defined: "Defined", optimised: "Optimised" };
                      const LEVEL_COLORS: Record<string, string> = { notStarted: "#dc2626", developing: "#a16207", defined: "#1d4ed8", optimised: "#15803d" };
                      return (
                        <div key={level} style={{ marginBottom: 5 }}>
                          <span style={{ fontSize: 10, fontWeight: 700, color: LEVEL_COLORS[level] || "#64748b" }}>{LEVEL_LABELS[level] || level}: </span>
                          <span style={{ fontSize: 11, color: "#475569" }}>{desc as string}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Summary Table */}
        <div style={{ marginTop: 40, pageBreakInside: "avoid" }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", marginBottom: 12 }}>Assessment Summary</h2>
          <table style={{ width: "100%", borderCollapse: "collapse", border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" }}>
            <thead>
              <tr style={{ background: "#0f172a", color: "#fff" }}>
                <th style={{ padding: "10px 14px", fontSize: 11, fontWeight: 600, textAlign: "left" }}>Discovery Area</th>
                <th style={{ padding: "10px 14px", fontSize: 11, fontWeight: 600, textAlign: "left" }}>Pillar</th>
                <th style={{ padding: "10px 14px", fontSize: 11, fontWeight: 600, textAlign: "left" }}>Stakeholder</th>
                <th style={{ padding: "10px 14px", fontSize: 11, fontWeight: 600, textAlign: "center", width: 120 }}>Maturity Rating</th>
                <th style={{ padding: "10px 14px", fontSize: 11, fontWeight: 600, textAlign: "left" }}>Priority Actions</th>
              </tr>
            </thead>
            <tbody>
              {guide.areas.map((area, i) => {
                const pillar = PILLAR_LOOKUP[area.pillar];
                return (
                  <tr key={i} style={{ borderTop: "1px solid #f1f5f9", background: i % 2 === 0 ? "#fff" : "#f8fafc" }}>
                    <td style={{ padding: "10px 14px", fontSize: 12, color: "#0f172a", fontWeight: 500 }}>{area.area}</td>
                    <td style={{ padding: "10px 14px" }}>
                      <span style={{ fontSize: 11, background: pillar?.color.badge, color: pillar?.color.text, borderRadius: 4, padding: "2px 8px", fontWeight: 600 }}>{pillar?.label}</span>
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: 11, color: "#64748b" }}>{area.stakeholder}</td>
                    <td style={{ padding: "10px 14px", textAlign: "center" }}>
                      <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
                        {[
                          { short: "NS",  full: "Not Started — no activity in this area yet" },
                          { short: "Dev", full: "Developing — work underway but not yet consistent or complete" },
                          { short: "Def", full: "Defined — documented, consistent, and operating as intended" },
                          { short: "Opt", full: "Optimised — continuously improved, audited, and embedded in operations" },
                        ].map(l => (
                          <span key={l.short} title={l.full} style={{ width: 22, height: 22, border: "1.5px solid #cbd5e1", borderRadius: 4, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 8, color: "#94a3b8", fontWeight: 600, cursor: "help" }}>{l.short}</span>
                        ))}
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ minHeight: 20, borderBottom: "1px solid #e2e8f0" }} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div style={{ marginTop: 40, paddingTop: 16, borderTop: "1px solid #e2e8f0", fontSize: 11, color: "#94a3b8", display: "flex", justifyContent: "space-between" }}>
          <span>{policy.name} Client Discovery · pretzelslab · {new Date().getFullYear()}</span>
          <span>Confidential · For discussion purposes only</span>
        </div>
      </div>
    </div>
  );
}

// ─── DIGEST Q&A ───────────────────────────────────────────────────────────────
function DigestQA({ policy, digest }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [showKeySetup, setShowKeySetup] = useState(false);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem("pl_ai_key") || "");

  const context = [
    `Policy: ${policy.name}`,
    `Type: ${policy.type} | Geography: ${policy.geography} | Year: ${policy.yearReleased}`,
    policy.regulatingBody ? `Regulating Body: ${policy.regulatingBody}` : "",
    `Summary: ${policy.summary}`,
    `TL;DR: ${digest.tldr}`,
    `Key Points: ${digest.criticalPoints.map(p => `${p.heading}: ${p.text}`).join("; ")}`,
    `Key Obligations: ${digest.keyObligations.join("; ")}`,
    `Who Needs to Act: ${digest.whoNeedsToAct.join(", ")}`,
    `Common Misconceptions: ${digest.commonMisconceptions.map(m => `Myth: ${m.myth} — Truth: ${m.truth}`).join("; ")}`,
    `Practical Tip: ${digest.practicalTip}`,
  ].filter(Boolean).join("\n");

  const saveKey = () => {
    if (!keyInput.trim()) return;
    localStorage.setItem("pl_ai_key", keyInput.trim());
    setApiKey(keyInput.trim());
    setKeyInput("");
    setShowKeySetup(false);
  };

  const ask = async () => {
    if (!question.trim() || !apiKey) return;
    setLoading(true); setAnswer(""); setError("");
    try {
      const res = await fetch("/.netlify/functions/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim(), context, apiKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setAnswer(data.answer);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ marginTop: 40, borderTop: "2px solid #e2e8f0", paddingTop: 32 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 2 }}>💬 Ask about this policy</div>
          <div style={{ fontSize: 12, color: "#94a3b8" }}>Get plain-English answers powered by Claude</div>
        </div>
        <button onClick={() => setShowKeySetup(v => !v)} title="API key settings"
          style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0", borderRadius: 7, padding: "5px 10px", cursor: "pointer", fontSize: 12 }}>
          ⚙ {apiKey ? "Key set ✓" : "Set key"}
        </button>
      </div>

      {showKeySetup && (
        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: 16, marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#0f172a", marginBottom: 8 }}>Anthropic API key — stored locally in your browser, never shared</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input type="password" value={keyInput} onChange={e => setKeyInput(e.target.value)}
              placeholder="sk-ant-..." onKeyDown={e => e.key === "Enter" && saveKey()}
              style={{ flex: 1, minWidth: 200, padding: "8px 12px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 13, outline: "none", fontFamily: "monospace" }} />
            <button onClick={saveKey} disabled={!keyInput.trim()}
              style={{ background: "#0f172a", color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>Save</button>
            {apiKey && <button onClick={() => { localStorage.removeItem("pl_ai_key"); setApiKey(""); setShowKeySetup(false); }}
              style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", borderRadius: 8, padding: "8px 14px", cursor: "pointer", fontSize: 12 }}>Remove</button>}
          </div>
          <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 8 }}>
            Get your key at console.anthropic.com · Stored in browser localStorage only
          </div>
        </div>
      )}

      {!apiKey && !showKeySetup && (
        <div style={{ background: "#f0f9ff", border: "1px solid #bae6fd", borderRadius: 10, padding: 14, marginBottom: 16, fontSize: 12, color: "#0369a1" }}>
          Click ⚙ Set key above to add your Anthropic API key and start asking questions about this policy.
        </div>
      )}

      {apiKey && (
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <input value={question} onChange={e => setQuestion(e.target.value)}
            onKeyDown={e => e.key === "Enter" && !loading && ask()}
            placeholder={`e.g. Does ${policy.name} apply to my SaaS product?`}
            style={{ flex: 1, padding: "10px 14px", border: "1px solid #e2e8f0", borderRadius: 10, fontSize: 13, outline: "none" }} />
          <button onClick={ask} disabled={loading || !question.trim()}
            style={{ background: loading || !question.trim() ? "#e2e8f0" : "#6366f1", color: loading || !question.trim() ? "#94a3b8" : "#fff", border: "none", borderRadius: 10, padding: "10px 20px", cursor: loading || !question.trim() ? "default" : "pointer", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap" }}>
            {loading ? "Thinking…" : "Ask →"}
          </button>
        </div>
      )}

      {error && (
        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: 14, marginBottom: 16, fontSize: 13, color: "#dc2626" }}>
          ⚠ {error}
        </div>
      )}

      {answer && (
        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6366f1", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 10 }}>Answer</div>
          <p style={{ margin: 0, fontSize: 13, color: "#334155", lineHeight: 1.85, whiteSpace: "pre-wrap" }}>{answer}</p>
          <button onClick={() => { setAnswer(""); setQuestion(""); }}
            style={{ marginTop: 12, background: "none", border: "none", color: "#94a3b8", fontSize: 11, cursor: "pointer", padding: 0 }}>
            Clear → ask another
          </button>
        </div>
      )}
    </div>
  );
}

// ─── POLICY DIGEST ────────────────────────────────────────────────────────────
function PolicyDigestDetail({ policy, onBack }) {
  const digest = POLICY_DIGESTS[policy.id];
  if (!digest) return <div style={{ padding: 40, textAlign: "center", color: "#94a3b8" }}>No digest available for this policy yet.</div>;

  return (
    <div style={{ minHeight: "100vh", background: "#fff", fontFamily: "'Inter','Segoe UI',sans-serif" }}>
      <div className="no-print" style={{ position: "sticky", top: 57, zIndex: 1000, background: "#0f172a", padding: "14px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <button onClick={onBack} style={{ color: "#a5b4fc", background: "none", border: "1px solid #334155", borderRadius: 8, padding: "6px 14px", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>← All Digests</button>
        <button onClick={() => window.print()} style={{ background: "#6366f1", color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>Print / PDF</button>
      </div>

      <div style={{ maxWidth: 800, margin: "0 auto", padding: "40px 32px" }}>
        {/* Header */}
        <div style={{ borderBottom: "3px solid #0f172a", paddingBottom: 24, marginBottom: 32 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>Policy Digest — Plain English Guide</div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 10 }}>
            <span style={{ fontSize: 36 }}>{policy.emoji}</span>
            <div>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: "#0f172a", lineHeight: 1.2 }}>{policy.name}</h1>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>{policy.type} · {policy.geography} · {policy.yearReleased}</div>
              {policy.regulatingBody && <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 3 }}>🏛 {policy.regulatingBody}</div>}
            </div>
          </div>
        </div>

        {/* TL;DR */}
        <div style={{ marginBottom: 32, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: 22 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>The Short Version</div>
          <p style={{ margin: 0, fontSize: 14, color: "#334155", lineHeight: 1.8 }}>{digest.tldr}</p>
        </div>

        {/* Critical Points */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 14 }}>What You Need to Understand</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {digest.criticalPoints.map((pt, i) => (
              <div key={i} style={{
                border: `1px solid ${pt.critical ? "#fecaca" : "#e2e8f0"}`,
                borderLeft: `4px solid ${pt.critical ? "#dc2626" : "#94a3b8"}`,
                borderRadius: 10,
                padding: "14px 18px",
                background: pt.critical ? "#fef2f2" : "#fff",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  {pt.critical && <span style={{ fontSize: 10, fontWeight: 700, color: "#dc2626", background: "#fee2e2", borderRadius: 4, padding: "2px 7px", textTransform: "uppercase", letterSpacing: "0.05em" }}>Critical</span>}
                  <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{pt.heading}</span>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: "#334155", lineHeight: 1.75 }}>{pt.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Key Obligations */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 14 }}>Key Obligations</div>
          <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 12, padding: 18 }}>
            {digest.keyObligations.map((ob, i) => (
              <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: i < digest.keyObligations.length - 1 ? 10 : 0 }}>
                <span style={{ color: "#15803d", fontSize: 14, flexShrink: 0, marginTop: 1 }}>✓</span>
                <span style={{ fontSize: 13, color: "#166534", lineHeight: 1.65 }}>{ob}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Who Needs to Act */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 12 }}>Who Needs to Act</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {digest.whoNeedsToAct.map((role, i) => (
              <span key={i} style={{ background: "#0f172a", color: "#e2e8f0", borderRadius: 20, padding: "5px 14px", fontSize: 12, fontWeight: 600 }}>{role}</span>
            ))}
          </div>
        </div>

        {/* Common Misconceptions */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", marginBottom: 14 }}>Common Misconceptions</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {digest.commonMisconceptions.map((mc, i) => (
              <div key={i} style={{ border: "1px solid #e2e8f0", borderRadius: 10, overflow: "hidden" }}>
                <div style={{ background: "#fef2f2", padding: "10px 16px", display: "flex", gap: 8, alignItems: "flex-start" }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: "#dc2626", flexShrink: 0, marginTop: 1 }}>✗</span>
                  <span style={{ fontSize: 13, color: "#7f1d1d", fontStyle: "italic", lineHeight: 1.6 }}>"{mc.myth}"</span>
                </div>
                <div style={{ background: "#f0fdf4", padding: "10px 16px", display: "flex", gap: 8, alignItems: "flex-start", borderTop: "1px solid #e2e8f0" }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: "#15803d", flexShrink: 0, marginTop: 1 }}>✓</span>
                  <span style={{ fontSize: 13, color: "#166534", lineHeight: 1.6 }}>{mc.truth}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Practical Tip */}
        <div style={{ background: "#fefce8", border: "1px solid #fef08a", borderRadius: 12, padding: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#a16207", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>💡 Where to Start</div>
          <p style={{ margin: 0, fontSize: 13, color: "#713f12", lineHeight: 1.75 }}>{digest.practicalTip}</p>
        </div>

        <DigestQA policy={policy} digest={digest} />

        <div style={{ marginTop: 40, paddingTop: 16, borderTop: "1px solid #e2e8f0", fontSize: 11, color: "#94a3b8", display: "flex", justifyContent: "space-between" }}>
          <span>{policy.name} Digest · pretzelslab · {new Date().getFullYear()}</span>
          <span>For informational purposes only — consult legal counsel for compliance decisions</span>
        </div>
      </div>

      <AcronymGlossary />
    </div>
  );
}

function PolicyDigestGrid({ policies, onSelect }) {
  const [search, setSearch] = useState("");
  const filtered = !search.trim() ? policies : policies.filter(p => {
    const digest = POLICY_DIGESTS[p.id];
    const s = search.toLowerCase();
    return [
      p.name, p.summary,
      digest?.tldr || "",
      ...(digest?.criticalPoints?.map((c: CriticalPoint) => c.heading + " " + c.text) || []),
      ...(digest?.keyObligations || []),
      ...(digest?.commonMisconceptions?.map((m: Misconception) => m.myth + " " + m.truth) || []),
    ].some(t => t.toLowerCase().includes(s));
  });

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "28px 32px" }}>
      <div style={{ marginBottom: 20, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#0f172a" }}>Policy Digest Library</h2>
          <p style={{ margin: "6px 0 0", fontSize: 14, color: "#64748b" }}>Plain-English guides to each AI governance policy — what it means, what it requires, and where to start.</p>
        </div>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search digests by keyword…"
          style={{ padding: "9px 14px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 13, outline: "none", minWidth: 260, background: "#fff" }}
        />
      </div>
      {filtered.length === 0 && (
        <div style={{ textAlign: "center", color: "#94a3b8", padding: "48px 0", fontSize: 14 }}>No digests match "{search}"</div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))", gap: 20 }}>
        {filtered.map(p => {
          const digest = POLICY_DIGESTS[p.id];
          const criticalCount = digest?.criticalPoints.filter(c => c.critical).length || 0;
          return (
            <div key={p.id} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, overflow: "hidden", display: "flex", flexDirection: "column" }}>
              <div style={{ background: p.color.bg, borderBottom: `1px solid ${p.color.border}`, padding: "16px 20px", display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 28 }}>{p.emoji}</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}><HL text={p.name} q={search} /></h3>
                  <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{p.type} · {p.geography}</div>
                </div>
              </div>
              <div style={{ padding: "14px 20px", flex: 1 }}>
                <p style={{ margin: 0, fontSize: 13, color: "#475569", lineHeight: 1.65 }}>
                  <HL text={(digest?.tldr || "").slice(0, 160) + "…"} q={search} />
                </p>
                <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {criticalCount > 0 && (
                    <span style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>
                      {criticalCount} Critical Points
                    </span>
                  )}
                  <span style={{ background: "#f0fdf4", color: "#15803d", border: "1px solid #bbf7d0", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 600 }}>
                    {digest?.keyObligations.length || 0} Obligations
                  </span>
                  <span style={{ background: "#f8fafc", color: "#64748b", border: "1px solid #e2e8f0", borderRadius: 6, padding: "2px 8px", fontSize: 11 }}>
                    {digest?.commonMisconceptions.length || 0} Misconceptions Corrected
                  </span>
                </div>
              </div>
              <div style={{ padding: "12px 20px", borderTop: "1px solid #f1f5f9" }}>
                {digest ? (
                  <button onClick={() => onSelect(p)} style={{ background: "#0f172a", color: "#fff", border: "none", borderRadius: 8, padding: "8px 18px", cursor: "pointer", fontSize: 13, fontWeight: 600, width: "100%" }}>
                    Read Digest →
                  </button>
                ) : (
                  <span style={{ fontSize: 12, color: "#94a3b8" }}>Digest coming soon</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── TOPICS VIEW ──────────────────────────────────────────────────────────────
function TopicsView({ onSelectPolicy }) {
  const [expanded, setExpanded] = useState(null);

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "28px 32px" }}>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#0f172a" }}>Four Pillars of AI Governance</h2>
        <p style={{ margin: "6px 0 0", fontSize: 14, color: "#64748b" }}>
          Every AI governance policy addresses some or all of these four interconnected pillars. Understanding each pillar — and how they depend on each other — is the foundation for interpreting any AI policy and knowing what work is required of your organisation.
        </p>
      </div>

      {/* Interdependency diagram (text-based) */}
      <div style={{ background: "#0f172a", borderRadius: 16, padding: 24, marginBottom: 28, color: "#fff" }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", marginBottom: 16, textTransform: "uppercase", letterSpacing: "0.08em" }}>How the pillars connect</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          {[
            { from: "Governance", to: "Ethics", how: "Sets the rules; enforces ethics through accountability" },
            { from: "Governance", to: "Risk", how: "Owns risk management programme and compliance" },
            { from: "Ethics", to: "Privacy", how: "Bias detection requires demographic data → tension with minimisation" },
            { from: "Ethics", to: "Risk", how: "Ethical failures (bias) directly create regulatory and reputational risk" },
            { from: "Privacy", to: "Risk", how: "Privacy breaches are a primary AI risk event (GDPR fines)" },
            { from: "Risk", to: "Governance", how: "Risk appetite and tolerance set at board level within governance" },
          ].map((link, i) => (
            <div key={i} style={{ background: "#1e293b", borderRadius: 10, padding: "10px 14px" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#818cf8" }}>{link.from} → {link.to}</div>
              <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4, lineHeight: 1.5 }}>{link.how}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Pillar Cards */}
      <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fill, minmax(520px, 1fr))" }}>
        {PILLARS.map(pillar => {
          const isOpen = expanded === pillar.id;
          // Which policies address this pillar?
          const coveringPolicies = POLICIES.filter(pol =>
            (POLICY_PILLAR_MAP[pol.id] || []).some(m => m.pillar === pillar.id)
          );

          return (
            <div key={pillar.id} style={{ background: "#fff", border: `1px solid ${pillar.color.border}`, borderRadius: 16, overflow: "hidden" }}>
              {/* Header */}
              <div style={{ background: pillar.color.bg, borderBottom: `1px solid ${pillar.color.border}`, padding: "16px 20px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontSize: 24 }}>{pillar.emoji}</span>
                      <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#0f172a" }}>{pillar.label}</h3>
                    </div>
                    <p style={{ margin: "8px 0 0", fontSize: 13, color: "#475569", lineHeight: 1.65, maxWidth: 440 }}>{pillar.definition}</p>
                  </div>
                </div>
              </div>

              <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
                {/* Why it matters */}
                <div style={{ background: "#fefce8", border: "1px solid #fef08a", borderRadius: 8, padding: "10px 14px" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#a16207", textTransform: "uppercase", letterSpacing: "0.05em" }}>Why It Matters</div>
                  <p style={{ margin: "4px 0 0", fontSize: 12, color: "#334155", lineHeight: 1.6 }}>{pillar.whyItMatters}</p>
                </div>

                {/* Key Principles */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Key Principles</div>
                  <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
                    {pillar.keyPrinciples.map((p, i) => (
                      <li key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, color: "#334155", lineHeight: 1.6 }}>
                        <span style={{ color: pillar.color.text, flexShrink: 0, marginTop: 2 }}>●</span>{p}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Work to be Done */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Work To Be Done</div>
                  <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
                    {pillar.workToBeDone.map((w, i) => (
                      <li key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, color: "#334155", lineHeight: 1.6 }}>
                        <span style={{ color: "#22c55e", flexShrink: 0, marginTop: 2 }}>✓</span>{w}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Related Updates */}
                <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: "10px 14px" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Related Policy Updates</div>
                  <p style={{ margin: "4px 0 0", fontSize: 12, color: "#475569", lineHeight: 1.6 }}>{pillar.relatedUpdates}</p>
                </div>

                {/* Interdependencies */}
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Interdependencies</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {pillar.interdependencies.map((dep, i) => (
                      <div key={i} style={{ background: PILLAR_LOOKUP[dep.pillar.toLowerCase()]?.color.bg || "#f8fafc", border: `1px solid ${PILLAR_LOOKUP[dep.pillar.toLowerCase()]?.color.border || "#e2e8f0"}`, borderRadius: 8, padding: "8px 12px" }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: PILLAR_LOOKUP[dep.pillar.toLowerCase()]?.color.text || "#334155" }}>
                          {PILLAR_LOOKUP[dep.pillar.toLowerCase()]?.emoji} ↔ {dep.pillar}
                        </div>
                        <p style={{ margin: "3px 0 0", fontSize: 12, color: "#475569", lineHeight: 1.5 }}>{dep.how}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Policies covering this pillar */}
                <div>
                  <button
                    onClick={() => setExpanded(isOpen ? null : pillar.id)}
                    style={{ background: "none", border: "none", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", padding: 0 }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      Policies Addressing This Pillar ({coveringPolicies.length})
                    </div>
                    <span style={{ color: "#94a3b8", fontSize: 14 }}>{isOpen ? "▲" : "▼"}</span>
                  </button>
                  {isOpen && (
                    <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
                      {coveringPolicies.map(pol => {
                        const mapping = (POLICY_PILLAR_MAP[pol.id] || []).find(m => m.pillar === pillar.id);
                        return (
                          <div key={pol.id} style={{ background: pol.color.bg, border: `1px solid ${pol.color.border}`, borderRadius: 10, padding: "10px 14px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <span>{pol.emoji}</span>
                                <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{pol.name}</span>
                                {mapping && <span style={{ fontSize: 10, fontWeight: 600, color: mapping.strength === "Primary" ? pol.color.text : "#64748b", background: mapping.strength === "Primary" ? pol.color.badge : "#f1f5f9", borderRadius: 4, padding: "1px 6px", border: `1px solid ${pol.color.border}` }}>{mapping.strength}</span>}
                              </div>
                              <button onClick={() => onSelectPolicy(pol)} style={{ background: "#0f172a", color: "#fff", border: "none", borderRadius: 6, padding: "4px 12px", cursor: "pointer", fontSize: 11, fontWeight: 600 }}>
                                View →
                              </button>
                            </div>
                            {mapping && <p style={{ margin: 0, fontSize: 12, color: "#475569", lineHeight: 1.55 }}>{mapping.impact}</p>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── POLICY DETAIL ────────────────────────────────────────────────────────────
function PolicyDetail({ policy, onBack, onViewDigest }: { policy: any; onBack: () => void; onViewDigest?: () => void }) {
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("All");
  const [filterRisk, setFilterRisk] = useState("All");
  const [filterPillar, setFilterPillar] = useState("All");
  const [expandedClauses, setExpandedClauses] = useState<Set<number>>(new Set());
  const toggleClause = (i: number) => setExpandedClauses(prev => { const n = new Set(prev); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const expandAll = () => setExpandedClauses(new Set(filtered.map((_, i) => i)));
  const collapseAll = () => setExpandedClauses(new Set());

  const categories = ["All", ...new Set(policy.clauses.map(c => c.category))];
  const pillarMapping = POLICY_PILLAR_MAP[policy.id] || [];

  const filtered = policy.clauses.filter(c => {
    const matchSearch = !search || [c.category, c.clause, c.parameter, c.description].some(f => f.toLowerCase().includes(search.toLowerCase()));
    const matchCat = filterCat === "All" || c.category === filterCat;
    const matchRisk = filterRisk === "All" || c.riskLevel === filterRisk;
    const matchPillar = filterPillar === "All" || c.pillars.includes(filterPillar);
    return matchSearch && matchCat && matchRisk && matchPillar;
  });

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", fontFamily: "'Inter','Segoe UI',sans-serif" }}>
      {/* ── Sticky header: name + summary + Latest only ── */}
      <div style={{ position: "sticky", top: 57, zIndex: 1000, background: "#fff", borderBottom: `2px solid ${policy.color.border}`, boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
        <div style={{ padding: "12px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <button onClick={onBack} style={{ color: "#6366f1", background: "none", border: "1px solid #e0e7ff", borderRadius: 8, padding: "5px 12px", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>← Back</button>
            <span style={{ fontSize: 22 }}>{policy.emoji}</span>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#0f172a" }}>{policy.name}</h1>
                <span style={{ background: policy.color.badge, color: policy.color.text, border: `1px solid ${policy.color.border}`, borderRadius: 6, padding: "2px 9px", fontSize: 11, fontWeight: 600 }}>{policy.type}</span>
                {policy.regulatingBody && <span style={{ fontSize: 11, color: "#94a3b8" }}>🏛 {policy.regulatingBody}</span>}
              </div>
              <p style={{ margin: "2px 0 0", fontSize: 11, color: "#64748b" }}>{policy.geography} · {policy.yearReleased} · <strong>Latest:</strong> {policy.latestUpdateSummary}</p>
            </div>
          </div>
          {!PREVIEW_MODE && <button onClick={() => exportDetailToCSV(policy)} style={{ background: "#0f172a", color: "#fff", border: "none", borderRadius: 8, padding: "7px 16px", cursor: "pointer", fontSize: 12, fontWeight: 500 }}>Export CSV</button>}
        </div>
      </div>{/* end sticky block */}

      {/* Pillar Coverage Banner — scrolls with page */}
      <div style={{ background: "#0f172a", padding: "10px 32px", display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em" }}>Pillar Coverage:</span>
        {pillarMapping.map(m => {
          const p = PILLAR_LOOKUP[m.pillar];
          return p ? (
            <span key={m.pillar} style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ background: p.color.badge, color: p.color.text, border: `1px solid ${p.color.border}`, borderRadius: 20, padding: "3px 11px", fontSize: 11, fontWeight: 600 }}>
                {p.emoji} {p.label}
              </span>
              <span style={{ fontSize: 10, color: m.strength === "Primary" ? "#a78bfa" : "#64748b", fontWeight: 600 }}>{m.strength}</span>
            </span>
          ) : null;
        })}
      </div>

      {/* Digest TL;DR — persisted from Digest Library */}
      {(() => {
        const digest = POLICY_DIGESTS[policy.id];
        if (!digest) return null;
        return (
          <div style={{ background: "#f0f4ff", borderBottom: "1px solid #c7d2fe", padding: "12px 32px", display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#6366f1", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 5 }}>📖 Plain-English Summary</div>
              <p style={{ margin: 0, fontSize: 12, color: "#1e1b4b", lineHeight: 1.7 }}>{digest.tldr}</p>
            </div>
            {onViewDigest && (
              <button onClick={onViewDigest}
                style={{ flexShrink: 0, background: "#6366f1", color: "#fff", border: "none", borderRadius: 8, padding: "7px 16px", fontSize: 12, fontWeight: 600, cursor: "pointer", alignSelf: "center" }}>
                Read full digest →
              </button>
            )}
          </div>
        );
      })()}

      {/* Filters */}
      <div style={{ padding: "10px 32px", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", background: "#fff", borderBottom: "2px solid #e2e8f0" }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Free-text search — try 'Article 5', 'bias', 'transparency', 'training data'…" style={{ flex: 1, minWidth: 240, padding: "7px 12px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 13, outline: "none" }} />
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)} style={{ padding: "7px 10px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12, background: "#fff" }}>
          {categories.map((c: any) => <option key={c as string}>{c as string}</option>)}
        </select>
        <select value={filterRisk} onChange={e => setFilterRisk(e.target.value)} style={{ padding: "7px 10px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12, background: "#fff" }}>
          {["All","Critical","High","Medium"].map(r => <option key={r}>{r}</option>)}
        </select>
        <select value={filterPillar} onChange={e => setFilterPillar(e.target.value)} style={{ padding: "7px 10px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12, background: "#fff" }}>
          {["All", ...PILLARS.map(p => p.id)].map(id => <option key={id} value={id}>{id === "All" ? "All Pillars" : `${PILLAR_LOOKUP[id]?.emoji} ${PILLAR_LOOKUP[id]?.label}`}</option>)}
        </select>
        <span style={{ fontSize: 11, color: "#94a3b8" }}>{filtered.length} clauses</span>
        <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
          <button onClick={expandAll} style={{ fontSize: 11, color: "#6366f1", background: "#eef2ff", border: "none", borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontWeight: 600 }}>Expand all</button>
          <button onClick={collapseAll} style={{ fontSize: 11, color: "#64748b", background: "#f1f5f9", border: "none", borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontWeight: 600 }}>Collapse all</button>
        </div>
      </div>

      {/* Clause Cards */}
      <div style={{ padding: "24px 32px", display: "flex", flexDirection: "column", gap: 10, position: "relative" }}>
        {PREVIEW_MODE && filtered.length > 3 && (
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "60%", background: "linear-gradient(to bottom, rgba(248,250,252,0) 0%, rgba(248,250,252,0.97) 45%)", zIndex: 10, display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 32, pointerEvents: "none" }}>
            <div style={{ pointerEvents: "auto", textAlign: "center", background: "#fff", border: "1px solid #c7d2fe", borderRadius: 14, padding: "20px 32px", boxShadow: "0 4px 24px rgba(99,102,241,0.12)" }}>
              <div style={{ fontSize: 22, marginBottom: 6 }}>🔒</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", marginBottom: 4 }}>Full clause detail protected</div>
              <div style={{ fontSize: 12, color: "#64748b", marginBottom: 14 }}>Showing {Math.min(3, filtered.length)} of {filtered.length} clauses · Contact Preeti for full platform access</div>
              <a href="https://www.linkedin.com/in/preetilal/" target="_blank" rel="noopener noreferrer"
                style={{ display: "inline-block", background: "#4f46e5", color: "#fff", borderRadius: 8, padding: "8px 22px", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>
                Request Access →
              </a>
            </div>
          </div>
        )}
        {(PREVIEW_MODE ? filtered.slice(0, 3) : filtered).map((c, i) => {
          const isOpen = expandedClauses.has(i);
          return (
            <div key={i} style={{ background: "#fff", border: `1px solid ${isOpen ? "#c7d2fe" : "#e2e8f0"}`, borderRadius: 12, overflow: "hidden", transition: "border-color 0.15s" }}>
              {/* Always-visible header — click to expand/collapse */}
              <button onClick={() => toggleClause(i)}
                style={{ width: "100%", background: isOpen ? "#f8fafc" : "#fff", border: "none", padding: "14px 20px", cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 13, color: "#94a3b8", flexShrink: 0 }}>{isOpen ? "▾" : "▸"}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 4, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: "#6366f1", background: "#eef2ff", borderRadius: 4, padding: "2px 8px" }}>
                      <HL text={c.category} q={search} />
                    </span>
                    <Tip text={`Reference: ${c.clause}${(c as any).subClauseRange ? " " + (c as any).subClauseRange : ""} — click to expand for full detail`} width={260}>
                      <span style={{ fontSize: 11, color: "#94a3b8", fontFamily: "monospace", cursor: "help" }}>
                        {c.clause}{(c as any).subClauseRange && <span style={{ color: "#6366f1", marginLeft: 4 }}>{(c as any).subClauseRange}</span>}
                      </span>
                    </Tip>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "#0f172a" }}>
                      <HL text={c.parameter} q={search} />
                    </h3>
                    <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                      {c.pillars.map(pid => <PillarBadge key={pid} pillarId={pid} />)}
                    </div>
                  </div>
                </div>
                <div style={{ flexShrink: 0 }}>
                  <RiskBadge level={c.riskLevel} />
                </div>
              </button>

              {/* Expanded detail */}
              {isOpen && (
                <div style={{ padding: "0 20px 18px", display: "flex", flexDirection: "column", gap: 12, borderTop: "1px solid #e2e8f0" }}>
                  <p style={{ margin: "14px 0 0", fontSize: 13, color: "#475569", lineHeight: 1.7 }}>
                    <HL text={c.description} q={search} />
                  </p>
                  {/* Sub-clauses — e.g. Art. 5(1)(a)–(h) */}
                  {(c as any).subClauses?.length > 0 && (
                    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "12px 16px" }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: "#6366f1", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 10 }}>
                        Sub-clause breakdown · {(c as any).subClauseRange}
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {(c as any).subClauses.map((sc: { ref: string; text: string }, si: number) => (
                          <div key={si} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                            <span style={{ fontSize: 10, fontWeight: 700, color: "#6366f1", background: "#eef2ff", borderRadius: 4, padding: "2px 7px", flexShrink: 0, marginTop: 1, fontFamily: "monospace" }}>
                              <HL text={sc.ref} q={search} />
                            </span>
                            <span style={{ fontSize: 12, color: "#334155", lineHeight: 1.65 }}>
                              <HL text={sc.text} q={search} />
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {[
                    { label: "Bias Consideration", value: c.biasConsideration, color: "#fef3c7", border: "#fde68a", text: "#92400e",
                      tip: "How this clause specifically addresses or creates bias risk — particularly around protected characteristics and demographic groups." },
                    { label: "Gender Consideration", value: c.genderConsideration, color: "#fdf2f8", border: "#f9a8d4", text: "#9d174d",
                      tip: "How this clause applies to gender equity — including design, data, and outcome requirements." },
                    { label: "Compliance Action", value: c.complianceAction, color: "#f0fdf4", border: "#bbf7d0", text: "#166534",
                      tip: "The specific steps your organisation must take to meet this requirement. These form the basis of your compliance evidence." },
                  ].map(field => (
                    <div key={field.label} style={{ background: field.color, border: `1px solid ${field.border}`, borderRadius: 8, padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                        <span style={{ fontSize: 10, fontWeight: 700, color: field.text, textTransform: "uppercase", letterSpacing: "0.05em" }}>{field.label}</span>
                        <Tip text={field.tip} width={270}>
                          <span style={{ fontSize: 11, color: field.text, opacity: 0.6, cursor: "help" }}>ⓘ</span>
                        </Tip>
                      </div>
                      <p style={{ margin: 0, fontSize: 12, color: "#334155", lineHeight: 1.65 }}>{field.value}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && <div style={{ textAlign: "center", padding: 48, color: "#94a3b8" }}>No clauses match your filters.</div>}
      </div>

      {/* Pillar Impact — moved to bottom so clause reading is uninterrupted */}
      <div style={{ background: "#fff", borderTop: "2px solid #e2e8f0", padding: "20px 32px 32px" }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12 }}>What This Policy Requires Across Each Pillar</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 8 }}>
          {pillarMapping.map(m => {
            const p = PILLAR_LOOKUP[m.pillar];
            return p ? (
              <div key={m.pillar} style={{ background: p.color.bg, border: `1px solid ${p.color.border}`, borderRadius: 8, padding: "8px 12px" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: p.color.text, marginBottom: 3 }}>{p.emoji} {p.label} <span style={{ fontSize: 10, fontWeight: 500, color: "#94a3b8" }}>— {m.strength}</span></div>
                <p style={{ margin: 0, fontSize: 11, color: "#475569", lineHeight: 1.5 }}>{m.impact}</p>
              </div>
            ) : null;
          })}
        </div>
      </div>
    </div>
  );
}

// ─── ACRONYM GLOSSARY ────────────────────────────────────────────────────────
const GLOSSARY: { acronym: string; full: string; note?: string }[] = [
  { acronym: "AAIA",     full: "AI Auditing & Assurance Intelligence Framework", note: "Structured internal audit methodology for AI systems" },
  { acronym: "AIIA",     full: "AI Impact Assessment", note: "ISO 42001 Annex B mandatory pre-deployment assessment" },
  { acronym: "CAAIA",    full: "Certified AI Auditor (AAIA)", note: "Professional certification for AI audit practitioners" },
  { acronym: "CMDB",     full: "Configuration Management Database" },
  { acronym: "COBIT",    full: "Control Objectives for Information and Related Technologies" },
  { acronym: "CSF",      full: "Cybersecurity Framework", note: "NIST CSF — NIST's cybersecurity risk management framework" },
  { acronym: "DORA",     full: "Digital Operational Resilience Act", note: "EU regulation for financial sector ICT resilience" },
  { acronym: "DPO",      full: "Data Protection Officer" },
  { acronym: "DPIA",     full: "Data Protection Impact Assessment", note: "GDPR-required privacy risk assessment" },
  { acronym: "EU AI Act",full: "European Union Artificial Intelligence Act" },
  { acronym: "FAIR",     full: "Factor Analysis of Information Risk", note: "Quantitative financial risk modelling framework" },
  { acronym: "FRIA",     full: "Fundamental Rights Impact Assessment", note: "EU AI Act Art. 27 — mandatory for high-risk AI deployers" },
  { acronym: "GDPR",     full: "General Data Protection Regulation" },
  { acronym: "GOVERN",   full: "NIST AI RMF — Govern function", note: "Establishes AI risk policies, roles, and culture" },
  { acronym: "GPAI",     full: "General Purpose AI", note: "Foundation/frontier models with broad capabilities (EU AI Act Art. 51–55)" },
  { acronym: "GRC",      full: "Governance, Risk & Compliance" },
  { acronym: "HHS",      full: "US Department of Health & Human Services" },
  { acronym: "HIPAA",    full: "Health Insurance Portability and Accountability Act" },
  { acronym: "ICT",      full: "Information & Communications Technology" },
  { acronym: "IIA",      full: "Institute of Internal Auditors" },
  { acronym: "ISO",      full: "International Organization for Standardization" },
  { acronym: "ISO 42001",full: "AI Management System Standard (ISO/IEC 42001:2023)", note: "Certifiable AI governance standard" },
  { acronym: "ISMS",     full: "Information Security Management System", note: "Governed by ISO 27001" },
  { acronym: "MAP",      full: "NIST AI RMF — Map function", note: "Identifies AI context, stakeholders, and risk categories" },
  { acronym: "MANAGE",   full: "NIST AI RMF — Manage function", note: "Risk response, treatment plans, and incident handling" },
  { acronym: "MEASURE",  full: "NIST AI RMF — Measure function", note: "Quantifies AI risks using defined metrics and fairness analysis" },
  { acronym: "NIST",     full: "National Institute of Standards and Technology", note: "US federal standards body" },
  { acronym: "NIST AI RMF", full: "NIST Artificial Intelligence Risk Management Framework" },
  { acronym: "NIST CSF", full: "NIST Cybersecurity Framework 2.0" },
  { acronym: "PCI DSS",  full: "Payment Card Industry Data Security Standard" },
  { acronym: "PCAOB",    full: "Public Company Accounting Oversight Board" },
  { acronym: "PDCA",     full: "Plan-Do-Check-Act", note: "ISO management system continual improvement cycle" },
  { acronym: "PHI",      full: "Protected Health Information", note: "HIPAA-covered personal health data" },
  { acronym: "QSA",      full: "Qualified Security Assessor", note: "PCI DSS certified third-party auditor" },
  { acronym: "RMF",      full: "Risk Management Framework" },
  { acronym: "SOC 2",    full: "System and Organization Controls 2", note: "AICPA trust services criteria for SaaS/cloud providers" },
  { acronym: "SOX",      full: "Sarbanes-Oxley Act", note: "US financial reporting and internal controls law" },
];

function AcronymGlossary() {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ borderTop: "1px solid #e2e8f0", background: "#f8fafc" }}>
      <button onClick={() => setOpen(o => !o)}
        style={{ width: "100%", background: "none", border: "none", padding: "12px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", fontSize: 12, fontWeight: 600, color: "#475569" }}>
        <span>📖 Acronym Glossary — {GLOSSARY.length} terms</span>
        <span style={{ fontSize: 11, color: "#94a3b8" }}>{open ? "▾ collapse" : "▸ expand"}</span>
      </button>
      {open && (
        <div style={{ padding: "4px 32px 20px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "6px 24px" }}>
          {GLOSSARY.map(g => (
            <div key={g.acronym} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "5px 0", borderBottom: "1px solid #e2e8f0" }}>
              <span style={{ minWidth: 110, fontSize: 11, fontWeight: 700, color: "#0f172a", fontFamily: "monospace" }}>{g.acronym}</span>
              <div>
                <span style={{ fontSize: 11, color: "#334155" }}>{g.full}</span>
                {g.note && <span style={{ fontSize: 10, color: "#94a3b8", display: "block" }}>{g.note}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── GRC BRIDGE DATA ─────────────────────────────────────────────────────────
const BRIDGE_LEVEL_CONFIG = {
  Requires:    { bg: "#fef2f2", border: "#fecaca", text: "#dc2626", label: "Requires AI Governance" },
  Extends:     { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8", label: "Extends to AI" },
  Complements: { bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d", label: "Complements" },
};

const GRC_FRAMEWORKS = [
  {
    id: "iso-27001", name: "ISO 27001", emoji: "🔐", type: "Standard", category: "Information Security",
    geography: "International", industries: ["All Sectors", "Technology", "Healthcare", "Financial", "Government"],
    color: { bg: "#f0f9ff", badge: "#e0f2fe", text: "#0369a1", border: "#bae6fd" },
    summary: "Global standard for information security management systems (ISMS). Certifiable, widely required by enterprise procurement and regulators.",
    keyFacts: ["Certifiable by accredited third-party auditors", "2022 revision added cloud, threat intel & supply chain controls", "ISO 42001 follows identical Annex SL structure — fast integration path"],
    aiPathways: [
      { policyId: "iso-42001", bridgeLevel: "Extends", note: "ISO 42001 uses the same Annex SL management system structure as ISO 27001. Existing ISMS holders can integrate AI governance with minimal additional overhead — one integrated audit." },
      { policyId: "eu-ai-act", bridgeLevel: "Complements", note: "EU AI Act security requirements (Art. 9, 15) reference ISO 27001-style controls. ISMS certification is strong evidence of compliance for high-risk AI system technical documentation." },
      { policyId: "nist-csf", bridgeLevel: "Complements", note: "ISO 27001 and NIST CSF controls map closely — organisations with ISO 27001 can cross-walk to NIST CSF 2.0 with a targeted gap analysis." },
    ],
  },
  {
    id: "gdpr", name: "GDPR", emoji: "🌐", type: "Regulation", category: "Data Privacy",
    geography: "EU / Europe + Extra-territorial", industries: ["All Sectors", "Technology", "Healthcare", "Financial"],
    color: { bg: "#f0fdf4", badge: "#dcfce7", text: "#15803d", border: "#bbf7d0" },
    summary: "EU foundational data protection law governing collection, processing, and rights over personal data. Article 22 directly restricts fully automated decisions with legal or significant effects.",
    keyFacts: ["Lawful basis required for all personal data processing", "Art. 22 restricts automated decisions — directly overlaps with AI Act obligations", "Extra-territorial: applies to any org processing EU residents' data"],
    aiPathways: [
      { policyId: "eu-ai-act", bridgeLevel: "Requires", note: "GDPR Art. 22 (automated decision-making) and EU AI Act high-risk AI requirements overlap directly — GDPR compliance is a prerequisite foundation for EU AI Act conformity. Both must be addressed together." },
      { policyId: "iso-42001", bridgeLevel: "Complements", note: "ISO 42001 Annex B covers AI system data governance — GDPR-compliant data management practices provide the baseline controls for AI data governance certification." },
      { policyId: "fair", bridgeLevel: "Complements", note: "FAIR quantification of AI-driven data processing risk supports GDPR Data Protection Impact Assessments with financially-grounded loss estimates." },
    ],
  },
  {
    id: "soc2", name: "SOC 2", emoji: "☁️", type: "Audit Framework", category: "Cloud / SaaS",
    geography: "United States (widely accepted globally)", industries: ["Technology", "Cloud / SaaS", "Financial"],
    color: { bg: "#f5f3ff", badge: "#ede9fe", text: "#7c3aed", border: "#ddd6fe" },
    summary: "AICPA trust service criteria for SaaS and cloud providers. Type II demonstrates sustained operational controls over 6–12 months. Required by enterprise buyers and investors.",
    keyFacts: ["5 Trust Service Criteria: Security, Availability, Processing Integrity, Confidentiality, Privacy", "Type II covers 6–12 month audit period", "AI model behaviour is increasingly in scope for SOC 2 audits"],
    aiPathways: [
      { policyId: "nist-ai-rmf", bridgeLevel: "Complements", note: "SOC 2 Processing Integrity and Security criteria map to NIST AI RMF's MEASURE and MANAGE functions — AI systems already in SOC 2 scope benefit directly from full RMF alignment." },
      { policyId: "iso-42001", bridgeLevel: "Complements", note: "SOC 2 provides the security baseline; ISO 42001 adds the governance, ethics, and accountability layer specific to AI systems — together they cover both trust and governance assurance." },
      { policyId: "eu-ai-act", bridgeLevel: "Complements", note: "EU AI Act Annex IV technical documentation requirements overlap with SOC 2 audit evidence artefacts — existing SOC 2 reports accelerate EU conformity assessment." },
    ],
  },
  {
    id: "pci-dss", name: "PCI DSS", emoji: "💳", type: "Standard", category: "Financial",
    geography: "Global", industries: ["Financial", "Retail", "Technology"],
    color: { bg: "#fefce8", badge: "#fef9c3", text: "#a16207", border: "#fde047" },
    summary: "Mandatory security standard for organisations storing, processing, or transmitting payment card data. v4.0 introduced requirements explicitly covering AI-assisted fraud detection systems.",
    keyFacts: ["12 requirements covering network, access, monitoring, and testing", "v4.0 (2024) customised approach covers AI fraud models", "Level 1 merchants require annual third-party QSA assessment"],
    aiPathways: [
      { policyId: "nist-ai-rmf", bridgeLevel: "Extends", note: "AI fraud detection models in PCI scope should be risk-managed under NIST AI RMF — Req. 10 (logging) and Req. 12 (risk management) map directly to the RMF MANAGE function." },
      { policyId: "fair", bridgeLevel: "Complements", note: "FAIR quantification of AI fraud model failure risk provides the financial loss modelling required for PCI DSS v4.0 targeted risk analysis." },
      { policyId: "eu-ai-act", bridgeLevel: "Complements", note: "AI fraud models processing EU cardholder data may qualify as high-risk under EU AI Act Annex III — PCI DSS compliance evidence supports the required technical documentation." },
    ],
  },
  {
    id: "hipaa", name: "HIPAA", emoji: "🏥", type: "Regulation", category: "Healthcare",
    geography: "United States", industries: ["Healthcare"],
    color: { bg: "#fff1f2", badge: "#ffe4e6", text: "#be123c", border: "#fecdd3" },
    summary: "US federal law governing protected health information (PHI). HHS 2024 guidance extends HIPAA Security Rule expectations to AI clinical decision support tools and diagnostic models.",
    keyFacts: ["Security Rule: administrative, physical & technical safeguards for ePHI", "AI clinical decision support tools are in scope if they process ePHI", "HHS 2024 guidance extends HIPAA expectations to AI model training data"],
    aiPathways: [
      { policyId: "nist-ai-rmf", bridgeLevel: "Requires", note: "HHS and FDA expect AI medical devices and clinical decision support tools to align with NIST AI RMF — HIPAA-regulated AI systems should treat RMF alignment as effectively mandated." },
      { policyId: "eu-ai-act", bridgeLevel: "Complements", note: "AI medical devices are classified high-risk under EU AI Act Annex III. HIPAA security controls provide baseline evidence for EU technical documentation when operating in both jurisdictions." },
      { policyId: "aaia", bridgeLevel: "Extends", note: "AI audit of clinical decision support tools under AAIA methodology directly addresses the HIPAA audit programme gap — extends the internal audit charter into AI model assurance." },
    ],
  },
  {
    id: "sox", name: "SOX", emoji: "📊", type: "Regulation", category: "Financial",
    geography: "United States", industries: ["Financial"],
    color: { bg: "#fff7ed", badge: "#ffedd5", text: "#c2410c", border: "#fed7aa" },
    summary: "US law requiring executives to certify financial report accuracy and auditors to assess internal controls. AI models in financial reporting, forecasting, or controls testing are increasingly in scope.",
    keyFacts: ["Section 404: annual management assessment of internal controls over financial reporting", "PCAOB 2024 guidance flags AI in audit processes as a key risk area", "AI influencing financial estimates or material disclosures falls within SOX scope"],
    aiPathways: [
      { policyId: "aaia", bridgeLevel: "Requires", note: "AI models in SOX scope require structured audit methodology — AAIA provides the audit programme to assess and report AI model reliability to the audit committee and board." },
      { policyId: "fair", bridgeLevel: "Extends", note: "FAIR quantification of AI model failure risk supports SOX 404 risk assessment — boards need financial loss estimates, not qualitative ratings, for material AI risks." },
      { policyId: "nist-ai-rmf", bridgeLevel: "Complements", note: "NIST AI RMF GOVERN and MEASURE functions provide the risk management evidence base for SOX 404 control documentation where AI systems are involved." },
    ],
  },
  {
    id: "cobit", name: "COBIT 2019", emoji: "⚙️", type: "Framework", category: "IT Governance",
    geography: "International", industries: ["All Sectors", "Technology", "Financial", "Government"],
    color: { bg: "#f8fafc", badge: "#f1f5f9", text: "#475569", border: "#e2e8f0" },
    summary: "ISACA's IT governance and management framework. 40 objectives across 5 domains. ISACA published AI-specific COBIT guidance (2023) extending governance objectives to AI systems.",
    keyFacts: ["40 governance and management objectives across 5 domains", "Integrates with ISO 27001, ITIL, and risk frameworks", "ISACA AI guidance (2023) extends COBIT objectives specifically to AI"],
    aiPathways: [
      { policyId: "iso-42001", bridgeLevel: "Extends", note: "ISO 42001 AI management system objectives map directly to COBIT governance objectives — COBIT-aligned organisations have a natural integration path into ISO 42001 certification." },
      { policyId: "nist-ai-rmf", bridgeLevel: "Complements", note: "COBIT's GOVERN domain and NIST AI RMF's GOVERN function are structurally aligned — combined adoption covers both IT and AI governance comprehensively." },
      { policyId: "aaia", bridgeLevel: "Complements", note: "COBIT audit objectives extend naturally to AI system audits — AAIA provides the domain-specific AI audit methodology to supplement COBIT's general IT audit approach." },
    ],
  },
  {
    id: "dora", name: "DORA", emoji: "🏛️", type: "Regulation", category: "Financial",
    geography: "EU / Europe", industries: ["Financial"],
    color: { bg: "#eff6ff", badge: "#dbeafe", text: "#1d4ed8", border: "#bfdbfe" },
    summary: "EU regulation requiring financial entities to manage and test digital operational resilience including ICT risk, incident reporting, and third-party AI provider oversight. Fully in force Jan 2025.",
    keyFacts: ["Applies to banks, insurers, investment firms, crypto-asset service providers", "Requires ICT risk framework, incident classification & threat-led penetration testing", "Third-party AI providers used by financial entities fall under DORA oversight"],
    aiPathways: [
      { policyId: "eu-ai-act", bridgeLevel: "Requires", note: "Financial entities subject to DORA and deploying high-risk AI must comply with both — EU AI Act and DORA requirements overlap for AI systems affecting operational resilience and ICT risk." },
      { policyId: "nist-ai-rmf", bridgeLevel: "Complements", note: "DORA ICT risk management is complemented by NIST AI RMF's MEASURE and MANAGE functions — particularly for AI models with operational continuity impact." },
      { policyId: "iso-42001", bridgeLevel: "Complements", note: "ISO 42001 provides the AI-specific governance layer that DORA's ICT risk management framework lacks — combined adoption addresses both operational resilience and AI governance obligations." },
    ],
  },
];

// ─── GRC BRIDGE TAB ──────────────────────────────────────────────────────────
const GRC_CATEGORIES = ["All", "Information Security", "Data Privacy", "Cloud / SaaS", "Financial", "Healthcare", "IT Governance"];
const GRC_INDUSTRIES  = ["All", "All Sectors", "Technology", "Financial", "Healthcare", "Cloud / SaaS", "Retail", "Government"];

function GRCBridgeTab({ onSelectAIPolicy }: { onSelectAIPolicy: (p: any) => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeIndustry, setActiveIndustry] = useState("All");

  const filtered = GRC_FRAMEWORKS.filter(f => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q || [
      f.name, f.category, f.geography, f.summary,
      ...f.keyFacts,
      ...f.aiPathways.map(p => {
        const pol = POLICIES.find(x => x.id === p.policyId);
        const shortName = (pol as { shortName?: string } | undefined)?.shortName;
        return pol ? pol.name + (shortName ? " " + shortName : "") : p.policyId;
      }),
    ].some(s => s.toLowerCase().includes(q));
    const matchCat = activeCategory === "All" || f.category === activeCategory;
    const matchInd = activeIndustry === "All" || f.industries.includes(activeIndustry);
    return matchSearch && matchCat && matchInd;
  });

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "28px 32px" }}>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#0f172a" }}>GRC & IT Compliance Bridge</h2>
        <p style={{ margin: "6px 0 0", fontSize: 14, color: "#64748b" }}>
          Already compliant with a traditional GRC or IT security framework? See which AI governance frameworks you additionally need — and how your existing work accelerates the journey.
        </p>
      </div>

      {/* Search + filters */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: "14px 16px" }}>
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search frameworks or AI policies — try 'NIST', 'ISO', 'GDPR', 'data privacy'…"
          style={{ width: "100%", padding: "8px 12px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box" }}
        />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: "#94a3b8", minWidth: 60 }}>Category</span>
          {GRC_CATEGORIES.map(cat => (
            <button key={cat} onClick={() => setActiveCategory(cat)}
              style={{ background: activeCategory === cat ? "#0f172a" : "#fff", color: activeCategory === cat ? "#fff" : "#475569", border: `1px solid ${activeCategory === cat ? "#0f172a" : "#e2e8f0"}`, borderRadius: 20, padding: "3px 11px", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
              {cat}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: "#94a3b8", minWidth: 60 }}>Industry</span>
          {GRC_INDUSTRIES.map(ind => (
            <button key={ind} onClick={() => setActiveIndustry(ind)}
              style={{ background: activeIndustry === ind ? "#6366f1" : "#fff", color: activeIndustry === ind ? "#fff" : "#475569", border: `1px solid ${activeIndustry === ind ? "#6366f1" : "#e2e8f0"}`, borderRadius: 20, padding: "3px 11px", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
              {ind}
            </button>
          ))}
        </div>
        {(search || activeCategory !== "All" || activeIndustry !== "All") && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 12, color: "#64748b" }}>{filtered.length} of {GRC_FRAMEWORKS.length} frameworks</span>
            <button onClick={() => { setSearch(""); setActiveCategory("All"); setActiveIndustry("All"); }}
              style={{ background: "none", border: "none", color: "#6366f1", fontSize: 12, fontWeight: 600, cursor: "pointer", padding: 0 }}>
              Clear filters ×
            </button>
          </div>
        )}
      </div>

      {/* Framework cards */}
      {filtered.length === 0 ? (
        <div style={{ textAlign: "center", color: "#94a3b8", padding: "48px 0", fontSize: 14 }}>No frameworks match your filters.</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(380px, 1fr))", gap: 20 }}>
          {filtered.map(f => {
            const isOpen = expanded === f.id;
            return (
              <div key={f.id} style={{ background: "#fff", border: `1px solid #e2e8f0`, borderTop: `3px solid ${f.color.text}`, borderRadius: 14, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                {/* Card header */}
                <div style={{ background: f.color.bg, borderBottom: `1px solid ${f.color.border}`, padding: "14px 18px", display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontSize: 26 }}>{f.emoji}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>{f.name}</h3>
                      <span style={{ background: f.color.badge, color: f.color.text, border: `1px solid ${f.color.border}`, borderRadius: 6, padding: "2px 8px", fontSize: 10, fontWeight: 600 }}>{f.type}</span>
                      <span style={{ background: "#f1f5f9", color: "#64748b", borderRadius: 6, padding: "2px 8px", fontSize: 10 }}>{f.category}</span>
                    </div>
                    <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{f.geography}</div>
                  </div>
                </div>

                {/* Body */}
                <div style={{ padding: "14px 18px", flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
                  <p style={{ margin: 0, fontSize: 12, color: "#475569", lineHeight: 1.65 }}>{f.summary}</p>
                  <div>
                    {f.keyFacts.map((fact, i) => (
                      <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 4 }}>
                        <span style={{ color: f.color.text, fontSize: 12, flexShrink: 0 }}>→</span>
                        <span style={{ fontSize: 11, color: "#64748b", lineHeight: 1.5 }}>{fact}</span>
                      </div>
                    ))}
                  </div>
                  {/* Industry tags */}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                    {f.industries.map(ind => (
                      <span key={ind} style={{ background: f.color.badge, color: f.color.text, border: `1px solid ${f.color.border}`, borderRadius: 20, padding: "2px 8px", fontSize: 10 }}>{ind}</span>
                    ))}
                  </div>

                  {/* AI Pathways toggle */}
                  <button
                    onClick={() => setExpanded(isOpen ? null : f.id)}
                    style={{ background: isOpen ? "#0f172a" : "#f8fafc", color: isOpen ? "#fff" : "#0f172a", border: "1px solid #e2e8f0", borderRadius: 8, padding: "9px 14px", cursor: "pointer", fontSize: 12, fontWeight: 600, display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}
                  >
                    <span>🤖 AI Governance Pathways from {f.name}</span>
                    <span style={{ fontSize: 11, opacity: 0.7 }}>{isOpen ? "▾" : "▸"} {f.aiPathways.length} frameworks</span>
                  </button>

                  {isOpen && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {f.aiPathways.map(pathway => {
                        const aiPolicy = POLICIES.find(p => p.id === pathway.policyId);
                        if (!aiPolicy) return null;
                        const cfg = BRIDGE_LEVEL_CONFIG[pathway.bridgeLevel];
                        return (
                          <div key={pathway.policyId} style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 10, padding: "10px 14px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                              <span style={{ fontSize: 16 }}>{aiPolicy.emoji}</span>
                              <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>{aiPolicy.name}</span>
                              <span style={{ color: cfg.text, border: `1px solid ${cfg.border}`, borderRadius: 20, padding: "2px 10px", fontSize: 10, fontWeight: 700, background: cfg.bg }}>{cfg.label}</span>
                            </div>
                            <p style={{ margin: "0 0 8px", fontSize: 11, color: "#334155", lineHeight: 1.65 }}>{pathway.note}</p>
                            <button onClick={() => onSelectAIPolicy(aiPolicy)} style={{ background: "#0f172a", color: "#fff", border: "none", borderRadius: 6, padding: "5px 12px", cursor: "pointer", fontSize: 11, fontWeight: 600 }}>
                              View AI Framework →
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer legend */}
      <div style={{ marginTop: 32, padding: "14px 18px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, fontSize: 12, color: "#64748b", lineHeight: 1.8 }}>
        <strong>Bridge key:</strong>&nbsp;
        <span style={{ color: "#dc2626", fontWeight: 600 }}>Requires AI Governance</span> — your existing framework creates AI obligations you must address. &nbsp;
        <span style={{ color: "#1d4ed8", fontWeight: 600 }}>Extends to AI</span> — your framework has a direct AI extension or successor standard. &nbsp;
        <span style={{ color: "#15803d", fontWeight: 600 }}>Complements</span> — existing compliance work accelerates or evidences AI governance requirements.
      </div>
    </div>
  );
}

// ─── FRAMEWORK NAVIGATOR TAB ─────────────────────────────────────────────────
function FrameworkNavigatorTab({ policies, onSelectPolicy }: { policies: any[]; onSelectPolicy: (p: any) => void }) {
  const [selIndustry, setSelIndustry] = useState("");
  const [selGeo, setSelGeo] = useState("");
  const [showAdvisory, setShowAdvisory] = useState(false);
  const hasSelection = !!(selIndustry && selGeo);

  const sortedPolicies = hasSelection ? [...policies].sort((a, b) => {
    const order: Record<string, number> = { Required: 0, Recommended: 1, Advisory: 2 };
    const ra = getNavRelevance(a.id, selIndustry, selGeo);
    const rb = getNavRelevance(b.id, selIndustry, selGeo);
    return (order[ra?.level ?? "Advisory"] ?? 3) - (order[rb?.level ?? "Advisory"] ?? 3);
  }) : policies;

  const primaryPolicies = hasSelection ? sortedPolicies.filter(p => {
    const r = getNavRelevance(p.id, selIndustry, selGeo);
    return !r || r.level === "Required" || r.level === "Recommended";
  }) : sortedPolicies;
  const advisoryPolicies = hasSelection ? sortedPolicies.filter(p => {
    const r = getNavRelevance(p.id, selIndustry, selGeo);
    return r?.level === "Advisory";
  }) : [];

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "28px 32px" }}>

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#0f172a" }}>Framework Navigator</h2>
        <p style={{ margin: "6px 0 0", fontSize: 14, color: "#64748b" }}>
          Understand which AI governance frameworks apply to your organisation — and why. Select your industry and geography to see a tailored view with plain-English explanations.
        </p>
      </div>

      {/* Selector */}
      <div style={{ background: "#0f172a", borderRadius: 14, padding: "20px 24px", marginBottom: 32 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 14 }}>Which frameworks apply to me?</div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
          <select
            value={selIndustry}
            onChange={e => setSelIndustry(e.target.value)}
            style={{ flex: 1, minWidth: 220, padding: "10px 14px", border: "1px solid #334155", borderRadius: 8, fontSize: 13, background: "#1e293b", color: "#f1f5f9", outline: "none" }}
          >
            <option value="">Select your industry…</option>
            {INDUSTRIES_NAV.map(i => <option key={i} value={i}>{i}</option>)}
          </select>
          <select
            value={selGeo}
            onChange={e => setSelGeo(e.target.value)}
            style={{ flex: 1, minWidth: 200, padding: "10px 14px", border: "1px solid #334155", borderRadius: 8, fontSize: 13, background: "#1e293b", color: "#f1f5f9", outline: "none" }}
          >
            <option value="">Select your geography…</option>
            {GEOS_NAV.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
          {hasSelection && (
            <button onClick={() => { setSelIndustry(""); setSelGeo(""); }} style={{ background: "transparent", color: "#64748b", border: "1px solid #334155", borderRadius: 8, padding: "10px 14px", cursor: "pointer", fontSize: 12 }}>
              Clear ✕
            </button>
          )}
        </div>
        {hasSelection && (
          <div style={{ marginTop: 14, display: "flex", gap: 16, flexWrap: "wrap" }}>
            {(["Required","Recommended","Advisory"] as NavLevel[]).map(level => {
              const count = policies.filter(p => getNavRelevance(p.id, selIndustry, selGeo)?.level === level).length;
              if (!count) return null;
              const cfg = NAV_LEVEL_CONFIG[level];
              return (
                <span key={level} style={{ fontSize: 12, fontWeight: 600, color: cfg.text, background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 20, padding: "3px 12px" }}>
                  {cfg.dot} {count} {level}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Framework Cards — Required + Recommended */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))", gap: 20 }}>
        {primaryPolicies.map(p => {
          const relevance = hasSelection ? getNavRelevance(p.id, selIndustry, selGeo) : null;
          const cfg = relevance ? NAV_LEVEL_CONFIG[relevance.level] : null;
          const highlights = FRAMEWORK_HIGHLIGHTS[p.id] || [];

          return (
            <div key={p.id} style={{
              background: "#fff",
              border: `1px solid ${cfg?.border || "#e2e8f0"}`,
              borderTop: cfg ? `3px solid ${cfg.text}` : `3px solid ${p.color.border}`,
              borderRadius: 14,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              transition: "border-color 0.2s",
            }}>
              {cfg && (
                <div style={{ background: cfg.bg, borderBottom: `1px solid ${cfg.border}`, padding: "6px 16px", display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: cfg.text }}>{cfg.dot} {cfg.label}</span>
                  <span style={{ fontSize: 11, color: "#64748b" }}>for {selIndustry} · {selGeo}</span>
                </div>
              )}
              <div style={{ background: p.color.bg, borderBottom: `1px solid ${p.color.border}`, padding: "14px 18px", display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 28 }}>{p.emoji}</span>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>{p.name}</h3>
                    <span style={{ background: p.color.badge, color: p.color.text, border: `1px solid ${p.color.border}`, borderRadius: 6, padding: "2px 8px", fontSize: 10, fontWeight: 600 }}>{p.type}</span>
                  </div>
                  <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{p.geography}</div>
                </div>
              </div>
              <div style={{ padding: "14px 18px", flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
                {relevance && (
                  <div style={{ background: cfg!.bg, border: `1px solid ${cfg!.border}`, borderRadius: 8, padding: "10px 14px" }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: cfg!.text, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>Why this applies to you</div>
                    <p style={{ margin: 0, fontSize: 12, color: "#334155", lineHeight: 1.65 }}>{relevance.reason}</p>
                  </div>
                )}
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Key Facts</div>
                  {highlights.map((h, i) => (
                    <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 4 }}>
                      <span style={{ color: p.color.text, fontSize: 12, flexShrink: 0, marginTop: 1 }}>→</span>
                      <span style={{ fontSize: 12, color: "#475569", lineHeight: 1.5 }}>{h}</span>
                    </div>
                  ))}
                </div>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: "#64748b", marginBottom: 5 }}>Most relevant industries</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                    {p.industries.slice(0, 4).map((ind: string) => (
                      <span key={ind} style={{ background: p.color.badge, color: p.color.text, border: `1px solid ${p.color.border}`, borderRadius: 20, padding: "2px 8px", fontSize: 10 }}>{ind}</span>
                    ))}
                    {p.industries.length > 4 && <span style={{ fontSize: 10, color: "#94a3b8" }}>+{p.industries.length - 4} more</span>}
                  </div>
                </div>
              </div>
              <div style={{ padding: "10px 18px", borderTop: "1px solid #f1f5f9" }}>
                <button onClick={() => onSelectPolicy(p)} style={{ background: "#0f172a", color: "#fff", border: "none", borderRadius: 8, padding: "8px 18px", cursor: "pointer", fontSize: 12, fontWeight: 600, width: "100%" }}>
                  View Full Detail →
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Advisory — collapsible section */}
      {hasSelection && advisoryPolicies.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <button
            onClick={() => setShowAdvisory(v => !v)}
            style={{ display: "flex", alignItems: "center", gap: 10, background: "none", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 18px", cursor: "pointer", fontSize: 13, color: "#64748b", fontWeight: 600, width: "100%", textAlign: "left" }}
          >
            <span style={{ fontSize: 14 }}>{showAdvisory ? "▾" : "▸"}</span>
            Also worth considering — {advisoryPolicies.length} Advisory framework{advisoryPolicies.length > 1 ? "s" : ""}
            <span style={{ marginLeft: "auto", fontSize: 11, color: "#94a3b8", fontWeight: 400 }}>These frameworks do not directly apply to your selection but may be relevant as your programme matures.</span>
          </button>
          {showAdvisory && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))", gap: 20, marginTop: 16 }}>
              {advisoryPolicies.map(p => {
                const relevance = getNavRelevance(p.id, selIndustry, selGeo);
                const cfg = NAV_LEVEL_CONFIG.Advisory;
                const highlights = FRAMEWORK_HIGHLIGHTS[p.id] || [];
                return (
                  <div key={p.id} style={{ background: "#fff", border: `1px solid ${cfg.border}`, borderTop: `3px solid ${cfg.text}`, borderRadius: 14, overflow: "hidden", display: "flex", flexDirection: "column", opacity: 0.85 }}>
                    <div style={{ background: cfg.bg, borderBottom: `1px solid ${cfg.border}`, padding: "6px 16px", display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: cfg.text }}>{cfg.dot} Advisory</span>
                      <span style={{ fontSize: 11, color: "#64748b" }}>for {selIndustry} · {selGeo}</span>
                    </div>
                    <div style={{ background: p.color.bg, borderBottom: `1px solid ${p.color.border}`, padding: "14px 18px", display: "flex", alignItems: "center", gap: 12 }}>
                      <span style={{ fontSize: 28 }}>{p.emoji}</span>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>{p.name}</h3>
                          <span style={{ background: p.color.badge, color: p.color.text, border: `1px solid ${p.color.border}`, borderRadius: 6, padding: "2px 8px", fontSize: 10, fontWeight: 600 }}>{p.type}</span>
                        </div>
                        <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{p.geography}</div>
                      </div>
                    </div>
                    <div style={{ padding: "14px 18px", flex: 1, display: "flex", flexDirection: "column", gap: 12 }}>
                      {relevance && (
                        <div style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 8, padding: "10px 14px" }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: cfg.text, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>Context</div>
                          <p style={{ margin: 0, fontSize: 12, color: "#334155", lineHeight: 1.65 }}>{relevance.reason}</p>
                        </div>
                      )}
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>Key Facts</div>
                        {highlights.map((h, i) => (
                          <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 4 }}>
                            <span style={{ color: p.color.text, fontSize: 12, flexShrink: 0, marginTop: 1 }}>→</span>
                            <span style={{ fontSize: 12, color: "#475569", lineHeight: 1.5 }}>{h}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={{ padding: "10px 18px", borderTop: "1px solid #f1f5f9" }}>
                      <button onClick={() => onSelectPolicy(p)} style={{ background: "#0f172a", color: "#fff", border: "none", borderRadius: 8, padding: "8px 18px", cursor: "pointer", fontSize: 12, fontWeight: 600, width: "100%" }}>
                        View Full Detail →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Footer note */}
      <div style={{ marginTop: 32, padding: "14px 18px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, fontSize: 12, color: "#64748b" }}>
        <strong>Note:</strong> Framework applicability depends on your specific AI systems, business activities, and risk profile. This navigator provides directional guidance only — consult legal counsel for a definitive compliance assessment. Most organisations operating internationally require a combination of frameworks. &nbsp;
        <span style={{ color: "#94a3b8" }}>Required = legally binding or effectively mandated by regulators. &nbsp; Recommended = strong industry expectation or best practice. &nbsp; Advisory = useful for mature risk programmes.</span>
      </div>
    </div>
  );
}

// ─── REGULATORY RADAR TAB ─────────────────────────────────────────────────────
function RegulatoryRadarTab({ policies, onSelectPolicy }: { policies: any[]; onSelectPolicy: (p: any) => void }) {
  const [filterStatus, setFilterStatus]   = useState("All");
  const [filterType,   setFilterType]     = useState("All");
  const [filterGeo,    setFilterGeo]      = useState("All");
  const [filterSev,    setFilterSev]      = useState("All");
  const [filterInd,    setFilterInd]      = useState("All");
  const [colSort,      setColSort]        = useState<string>("date");
  const [sortDir,      setSortDir]        = useState<"asc"|"desc">("asc");
  const [hoveredInd,   setHoveredInd]     = useState<number | null>(null);
  const [keyWatchTip,  setKeyWatchTip]    = useState<{ top: number; bottom: number; left: number; text: string } | null>(null);

  function handleColSort(key: string) {
    if (colSort === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setColSort(key); setSortDir("asc"); }
  }

  function deriveSeverity(p: any): "Critical"|"High"|"Medium" {
    const meta = RADAR_META[p.id];
    if (meta?.severity) return meta.severity;
    if (p.clauses?.some((c: any) => c.riskLevel === "Critical")) return "Critical";
    if (p.clauses?.some((c: any) => c.riskLevel === "High")) return "High";
    return "Medium";
  }

  function daysUntil(d: string) { return Math.ceil((new Date(d).getTime() - Date.now()) / 86400000); }
  function fmtDate(d: string)   { return new Date(d).toLocaleDateString("en-GB", { day:"numeric", month:"short", year:"numeric", timeZone:"UTC" }); }

  const enriched = policies.map(p => ({
    ...p,
    radar: RADAR_META[p.id] ?? { status: "In Force" as const, enforcementDate: p.latestUpdateDate, severity: deriveSeverity(p), keyWatch: p.latestUpdateSummary },
    sev: deriveSeverity(p),
  }));

  const SEV_ORDER: Record<string, number>    = { Critical: 0, High: 1, Medium: 2 };
  const STATUS_ORDER: Record<string, number> = { "In Force": 0, "Upcoming": 1, "Proposed": 2, "Consultation": 3 };

  function colSortVal(p: any): string | number {
    switch (colSort) {
      case "name":       return p.name.toLowerCase();
      case "geo":        return p.geography.split(" /")[0].trim().toLowerCase();
      case "type":       return p.type.toLowerCase();
      case "industries": return p.industries.length;
      case "date":       return new Date(p.radar.enforcementDate).getTime();
      case "status":     return STATUS_ORDER[p.radar.status] ?? 9;
      case "severity":   return SEV_ORDER[p.sev] ?? 9;
      default:           return 0;
    }
  }

  const filtered = enriched
    .filter(p => filterStatus === "All" || p.radar.status === filterStatus)
    .filter(p => filterType   === "All" || p.type === filterType)
    .filter(p => filterGeo    === "All" || p.geography.includes(filterGeo))
    .filter(p => filterSev    === "All" || p.sev === filterSev)
    .filter(p => filterInd    === "All" || p.industries.includes(filterInd))
    .sort((a, b) => {
      const va = colSortVal(a), vb = colSortVal(b);
      const cmp = typeof va === "string" ? va.localeCompare(vb as string) : (va as number) - (vb as number);
      return sortDir === "asc" ? cmp : -cmp;
    });

  const statusCounts = enriched.reduce<Record<string, number>>((acc, p) => { acc[p.radar.status] = (acc[p.radar.status] || 0) + 1; return acc; }, {});
  const geos  = [...new Set(policies.map(p => p.geography.split(" /")[0].trim()))];
  const types = [...new Set(policies.map(p => p.type))];
  const industries = [...new Set(policies.flatMap(p => p.industries))].sort();

  const SEV_CFG: Record<string, { bg: string; text: string; border: string; dot: string }> = {
    Critical: { bg: "#fef2f2", text: "#dc2626", border: "#fecaca", dot: "●" },
    High:     { bg: "#fff7ed", text: "#ea580c", border: "#fed7aa", dot: "◉" },
    Medium:   { bg: "#fefce8", text: "#ca8a04", border: "#fde68a", dot: "○" },
  };
  const STA_CFG: Record<string, { bg: string; text: string; border: string }> = {
    "In Force":     { bg: "#f0fdf4", text: "#16a34a", border: "#bbf7d0" },
    "Upcoming":     { bg: "#eff6ff", text: "#2563eb", border: "#bfdbfe" },
    "Proposed":     { bg: "#fffbeb", text: "#d97706", border: "#fde68a" },
    "Consultation": { bg: "#f8fafc", text: "#64748b", border: "#e2e8f0" },
  };
  const TYPE_CFG: Record<string, { bg: string; text: string }> = {
    Regulation: { bg: "#fef2f2", text: "#dc2626" },
    Framework:  { bg: "#eff6ff", text: "#2563eb" },
    Standard:   { bg: "#f0fdf4", text: "#16a34a" },
    Methodology:{ bg: "#fdf4ff", text: "#9333ea" },
  };

  const sel = { fontSize: 12, padding: "6px 10px", borderRadius: 8, border: "1px solid #e2e8f0", background: "#fff", color: "#374151", outline: "none" };

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", margin: "0 0 4px" }}>Regulatory Radar</h2>
        <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>All AI laws and frameworks — jurisdiction, type, enforcement date, status, and what to expect.</p>
      </div>

      {/* Status quick-filter chips */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        {(["All", "In Force", "Upcoming", "Proposed", "Consultation"] as const).map(s => {
          const cfg = STA_CFG[s] || { bg: "#0f172a", text: "#fff", border: "#0f172a" };
          const active = filterStatus === s;
          return (
            <button key={s} onClick={() => setFilterStatus(s)} style={{
              padding: "5px 13px", borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: "pointer",
              border: `1.5px solid ${active ? (s === "All" ? "#0f172a" : cfg.border) : "#e2e8f0"}`,
              background: active ? (s === "All" ? "#0f172a" : cfg.bg) : "transparent",
              color: active ? (s === "All" ? "#fff" : cfg.text) : "#94a3b8",
            }}>
              {s}{s === "All" ? ` · ${enriched.length}` : statusCounts[s] ? ` · ${statusCounts[s]}` : ""}
            </button>
          );
        })}
      </div>

      {/* Filter bar */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 18 }}>
        <select value={filterType} onChange={e => setFilterType(e.target.value)} style={sel}>
          <option value="All">All types</option>
          {types.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={filterGeo} onChange={e => setFilterGeo(e.target.value)} style={sel}>
          <option value="All">All jurisdictions</option>
          {geos.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
        <select value={filterSev} onChange={e => setFilterSev(e.target.value)} style={sel}>
          <option value="All">All severity</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
        </select>
        <select value={filterInd} onChange={e => setFilterInd(e.target.value)} style={sel}>
          <option value="All">All industries</option>
          {industries.map(ind => <option key={ind} value={ind}>{ind}</option>)}
        </select>
        <span style={{ fontSize: 12, color: "#94a3b8", marginLeft: "auto" }}>{filtered.length} of {enriched.length} shown</span>
      </div>

      {/* Table */}
      <div style={{ overflowX: "auto", borderRadius: 12, border: "1px solid #e2e8f0" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
              {([
                ["Law / Framework", "name"],
                ["Jurisdiction",    "geo"],
                ["Type",            "type"],
                ["Industries",      "industries"],
                ["Enforcement",     "date"],
                ["Status",          "status"],
                ["Severity",        "severity"],
                ["What to expect",  null],
              ] as [string, string | null][]).map(([h, key]) => {
                const active = key && colSort === key;
                return (
                  <th key={h}
                    onClick={() => key && handleColSort(key)}
                    style={{
                      textAlign: "left", padding: "10px 12px", fontWeight: 600, fontSize: 11,
                      whiteSpace: "nowrap", cursor: key ? "pointer" : "default",
                      userSelect: "none" as const,
                      color: active ? "#0f172a" : "#64748b",
                      background: active ? "#eef2f7" : undefined,
                      borderBottom: active ? "2px solid #6366f1" : undefined,
                    }}
                  >
                    {h}
                    {key && (
                      <span style={{ marginLeft: 4, fontSize: 9, color: active ? "#6366f1" : "#cbd5e1" }}>
                        {active ? (sortDir === "asc" ? "▲" : "▼") : "⇅"}
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filtered.map((p, i) => {
              const sc  = SEV_CFG[p.sev] ?? SEV_CFG.Medium;
              const stc = STA_CFG[p.radar.status] ?? STA_CFG["In Force"];
              const tc  = TYPE_CFG[p.type] ?? { bg: "#f1f5f9", text: "#64748b" };
              const days = p.radar.status === "Upcoming" ? daysUntil(p.radar.enforcementDate) : null;
              return (
                <tr key={p.id}
                  onClick={() => onSelectPolicy(p)}
                  style={{ borderBottom: i < filtered.length - 1 ? "1px solid #f1f5f9" : "none", background: i % 2 === 0 ? "#fff" : "#fafafa", cursor: "pointer" }}
                  onMouseEnter={e => (e.currentTarget.style.background = "#f0f9ff")}
                  onMouseLeave={e => (e.currentTarget.style.background = i % 2 === 0 ? "#fff" : "#fafafa")}
                >
                  {/* Law name */}
                  <td style={{ padding: "11px 12px", fontWeight: 600, color: "#0f172a", whiteSpace: "nowrap" }}>
                    <span style={{ marginRight: 6 }}>{p.emoji}</span>{p.name}
                    {p.radar.nextDeadline && (
                      <span style={{ display: "block", fontSize: 10, color: "#f59e0b", fontWeight: 500, marginTop: 2 }}>
                        Next deadline: {fmtDate(p.radar.nextDeadline)}
                      </span>
                    )}
                  </td>
                  {/* Jurisdiction */}
                  <td style={{ padding: "11px 12px", color: "#374151", whiteSpace: "nowrap", fontSize: 12 }}>
                    {p.geography.split(" /")[0].trim()}
                  </td>
                  {/* Type */}
                  <td style={{ padding: "11px 12px", whiteSpace: "nowrap" }}>
                    <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: tc.bg, color: tc.text, fontWeight: 600 }}>{p.type}</span>
                  </td>
                  {/* Industries — shows first 2, hover reveals all */}
                  <td style={{ padding: "11px 12px" }}>
                    <div
                      style={{ position: "relative", display: "inline-block" }}
                      onMouseEnter={() => p.industries.length > 2 && setHoveredInd(i)}
                      onMouseLeave={() => setHoveredInd(null)}
                    >
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 3, minWidth: 120 }}>
                        {p.industries.slice(0, 2).map((ind: string) => (
                          <span key={ind} style={{ fontSize: 10, padding: "1px 6px", borderRadius: 8, background: "#f1f5f9", color: "#64748b", whiteSpace: "nowrap" }}>{ind}</span>
                        ))}
                        {p.industries.length > 2 && (
                          <span style={{ fontSize: 10, color: "#2563eb", whiteSpace: "nowrap", cursor: "default", textDecoration: "underline dotted" }}>
                            +{p.industries.length - 2} more
                          </span>
                        )}
                      </div>
                      {hoveredInd === i && p.industries.length > 2 && (
                        <div style={{
                          position: "absolute", top: "100%", left: 0, zIndex: 50,
                          background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10,
                          boxShadow: "0 4px 16px rgba(0,0,0,0.10)", padding: "10px 12px",
                          minWidth: 180, marginTop: 4,
                        }}>
                          <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>All industries</div>
                          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                            {p.industries.map((ind: string) => (
                              <span key={ind} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 8, background: "#f1f5f9", color: "#374151", whiteSpace: "nowrap" }}>{ind}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </td>
                  {/* Enforcement date */}
                  <td style={{ padding: "11px 12px", color: "#374151", whiteSpace: "nowrap", fontSize: 12 }}>
                    {fmtDate(p.radar.enforcementDate)}
                  </td>
                  {/* Status */}
                  <td style={{ padding: "11px 12px", whiteSpace: "nowrap" }}>
                    <span style={{ fontSize: 11, padding: "3px 9px", borderRadius: 12, background: stc.bg, color: stc.text, border: `1px solid ${stc.border}`, fontWeight: 600, whiteSpace: "nowrap" }}>
                      {p.radar.status}{days !== null && days > 0 ? ` · ${days}d` : ""}
                    </span>
                  </td>
                  {/* Severity */}
                  <td style={{ padding: "11px 12px", whiteSpace: "nowrap" }}>
                    <span style={{ fontSize: 11, padding: "3px 9px", borderRadius: 12, background: sc.bg, color: sc.text, border: `1px solid ${sc.border}`, fontWeight: 600 }}>
                      {sc.dot} {p.sev}
                    </span>
                  </td>
                  {/* Key watch — 2-line clamp with full tooltip on hover (fixed-position to avoid overflow clipping) */}
                  <td style={{ padding: "11px 12px", color: "#64748b", fontSize: 12, maxWidth: 300 }}>
                    <div
                      style={{ width: "100%" }}
                      onMouseEnter={e => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const clampedLeft = Math.min(rect.left, window.innerWidth - 440);
                        setKeyWatchTip({ top: rect.top, bottom: rect.bottom, left: Math.max(8, clampedLeft), text: p.radar.keyWatch });
                      }}
                      onMouseLeave={() => setKeyWatchTip(null)}
                    >
                      <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" as const, overflow: "hidden", cursor: "default", textDecoration: "underline dotted #cbd5e1" }}>
                        {p.radar.keyWatch}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: "48px 0", color: "#94a3b8", fontSize: 14 }}>No laws match the current filters.</div>
        )}
      </div>

      {/* Key watch fixed tooltip — outside overflow wrapper, never gets clipped */}
      {keyWatchTip && (() => {
        const TOOLTIP_EST_HEIGHT = 200; // generous estimate
        const showBelow = keyWatchTip.top < TOOLTIP_EST_HEIGHT + 16;
        return (
          <div style={{
            position: "fixed",
            top: showBelow ? keyWatchTip.bottom + 8 : keyWatchTip.top - 8,
            left: keyWatchTip.left,
            transform: showBelow ? "none" : "translateY(-100%)",
            zIndex: 9999,
            background: "#1e293b", color: "#f1f5f9",
            borderRadius: 10, boxShadow: "0 4px 20px rgba(0,0,0,0.25)",
            padding: "12px 16px", maxWidth: 420, width: "max-content",
            fontSize: 12, lineHeight: 1.65, pointerEvents: "none",
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: "#94a3b8", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>What to expect</div>
            {keyWatchTip.text}
          </div>
        );
      })()}

      {/* Legend */}
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 16, paddingTop: 12, borderTop: "1px solid #f1f5f9" }}>
        <span style={{ fontSize: 11, color: "#94a3b8" }}>Status:</span>
        {Object.entries(STA_CFG).map(([k, v]) => (
          <span key={k} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 10, background: v.bg, color: v.text, border: `1px solid ${v.border}` }}>{k}</span>
        ))}
        <span style={{ fontSize: 11, color: "#94a3b8", marginLeft: 8 }}>Severity:</span>
        {Object.entries(SEV_CFG).map(([k, v]) => (
          <span key={k} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 10, background: v.bg, color: v.text, border: `1px solid ${v.border}` }}>{v.dot} {k}</span>
        ))}
        <span style={{ fontSize: 11, color: "#94a3b8", marginLeft: "auto" }}>Click any row for full detail →</span>
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function AIGovernanceTracker() {
  const isLocal = import.meta.env.DEV;
  const [unlockedState, setUnlocked] = useState(() => {
    try { return localStorage.getItem("pl_session_access") === "1"; } catch { return false; }
  });
  const unlocked = unlockedState || TRACKER_UNGATED;
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [unlockCode, setUnlockCode] = useState("");
  const [unlockError, setUnlockError] = useState(false);

  // Visitor access — granted when user clicks "Explore Policy Grid →" on the gate page.
  // Stored in sessionStorage so it resets each browser session.
  const [visitorAccess, setVisitorAccess] = useState(() => {
    try { return sessionStorage.getItem("pl_visitor_access") === "1"; } catch { return false; }
  });

  const grantVisitorAccess = () => {
    try { sessionStorage.setItem("pl_visitor_access", "1"); } catch {}
    setVisitorAccess(true);
  };

  const tryUnlock = async () => {
    // Sent exactly as entered — the master code is compared byte-for-byte
    // server-side (api/verify-master-code.ts). This modal only ever accepts
    // the master code (there is no page code for it), so the page-code
    // normalization that used to be here served no purpose and made any
    // mixed-case PORTFOLIO_MASTER_CODE impossible to authenticate with.
    if (await verifyMasterCode(unlockCode)) {
      try { localStorage.setItem("pl_session_access", "1"); } catch {}
      markOwnerExcluded();
      retractPendingVisit();
      setUnlocked(true); setShowUnlockModal(false); setUnlockCode(""); setVisitorAccess(true);
    } else {
      setUnlockError(true); setTimeout(() => setUnlockError(false), 800); setUnlockCode("");
    }
  };

  const doLock = () => {
    // Deliberately does NOT remove "pl_session_access" — that key is the
    // site-wide master PageGate unlock flag. This button only previews the
    // locked/visitor view of THIS page; it must not relock every other
    // gated page. Analytics owner-exclusion now lives on its own key
    // (pl_owner_exclusion, see src/lib/ownerExclusion.ts) that this
    // function never touches at all, so — unlike before — there's no way
    // for this button to affect the owner's own visit-logging exclusion,
    // even indirectly.
    try { sessionStorage.removeItem("pl_visitor_access"); } catch {}
    setUnlocked(false); setVisitorAccess(false);
  };
  const navigate = useNavigate();
  const [view, setView] = useState("policies");   // "policies" | "topics" | "digests"
  const [selected, setSelected] = useState(null);
  const [selectedGuide, setSelectedGuide] = useState(null);
  const [selectedDigest, setSelectedDigest] = useState(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("All");
  const [filterGeo, setFilterGeo] = useState("All");
  const [globalSearch, setGlobalSearch] = useState("");
  const [showGlobalResults, setShowGlobalResults] = useState(false);

  const globalResults = globalSearch.trim().length > 1 ? (() => {
    const s = globalSearch.toLowerCase();
    const policies = POLICIES.filter(p =>
      [p.name, p.summary, p.geography, ...p.industries].some(t => t.toLowerCase().includes(s))
    ).map(p => ({ type: "policy" as const, id: p.id, label: p.name, sub: p.type + " · " + p.geography, emoji: p.emoji, item: p }));
    const grc = GRC_FRAMEWORKS.filter(f =>
      [f.name, f.summary, f.category, f.geography].some(t => t.toLowerCase().includes(s))
    ).map(f => ({ type: "grc" as const, id: f.id, label: f.name, sub: f.category + " · " + f.geography, emoji: f.emoji, item: f }));
    return [...policies, ...grc];
  })() : [];

  const types = ["All", ...new Set(POLICIES.map(p => p.type))];
  const geos  = ["All", ...new Set(POLICIES.map(p => p.geography.split(" /")[0].trim()))];

  const filtered = useMemo(() => POLICIES.filter(p => {
    const s = search.toLowerCase();
    const matchSearch = !s || [p.name, p.summary, p.geography, ...p.industries].some(f => f.toLowerCase().includes(s));
    const matchType = filterType === "All" || p.type === filterType;
    const matchGeo  = filterGeo  === "All" || p.geography.startsWith(filterGeo);
    return matchSearch && matchType && matchGeo;
  }), [search, filterType, filterGeo]);

  if (selectedGuide) return <PolicyGuide policy={selectedGuide} onBack={() => setSelectedGuide(null)} />;
  if (selected) return <PolicyDetail policy={selected} onBack={() => setSelected(null)} onViewDigest={() => { setSelectedDigest(selected); setSelected(null); }} />;
  if (selectedDigest) return <PolicyDigestDetail policy={selectedDigest} onBack={() => setSelectedDigest(null)} />;

  // ── Gate page — shown to first-time visitors before they request access ──
  if (!visitorAccess && !unlocked) {
    return (
      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0f2040 100%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 24px", fontFamily: "'Inter','Segoe UI',sans-serif" }}>
        {/* Logo mark */}
        <div style={{ width: 64, height: 64, borderRadius: 18, background: "linear-gradient(135deg,#6366f1,#818cf8)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, marginBottom: 28, boxShadow: "0 8px 32px rgba(99,102,241,0.4)" }}>⚖️</div>

        <div style={{ textAlign: "center", maxWidth: 560 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#6366f1", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 12 }}>AI Ethics & Governance Intelligence</div>
          <h1 style={{ margin: "0 0 16px", fontSize: 32, fontWeight: 800, color: "#fff", lineHeight: 1.2 }}>Global AI Policy Tracker</h1>
          <p style={{ margin: "0 0 12px", fontSize: 15, color: "#94a3b8", lineHeight: 1.7 }}>
            Clause-level detail across EU AI Act, NIST AI RMF, ISO 42001, FAIR & AAIA.
            Four-pillar framework covering Governance, Ethics, Privacy & Risk.
          </p>
          <p style={{ margin: "0 0 36px", fontSize: 14, color: "#64748b", lineHeight: 1.6 }}>
            Includes bias & gender analysis, compliance deadlines, and a GRC bridge.
            Built for AI practitioners, policy teams, and governance consultants.
          </p>

          {/* Stats row */}
          <div style={{ display: "flex", gap: 32, justifyContent: "center", marginBottom: 40, flexWrap: "wrap" }}>
            {[
              { v: POLICIES.length, l: "Policies" },
              { v: POLICIES.reduce((s, p) => s + p.clauses.length, 0), l: "Clauses" },
              { v: PILLARS.length, l: "Pillars" },
              { v: new Set(POLICIES.flatMap(p => p.industries)).size, l: "Industries" },
            ].map(s => (
              <div key={s.l} style={{ textAlign: "center" }}>
                <div style={{ fontSize: 26, fontWeight: 800, color: "#818cf8" }}>{s.v}</div>
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{s.l}</div>
              </div>
            ))}
          </div>

          {/* CTAs */}
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              onClick={grantVisitorAccess}
              style={{ background: "#6366f1", color: "#fff", border: "none", borderRadius: 12, padding: "14px 32px", fontSize: 15, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 20px rgba(99,102,241,0.4)" }}
            >
              Explore Policy Grid →
            </button>
            <a
              href="https://www.linkedin.com/in/preetilal/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ background: "transparent", color: "#94a3b8", border: "1px solid #334155", borderRadius: 12, padding: "14px 32px", fontSize: 15, fontWeight: 600, cursor: "pointer", textDecoration: "none", display: "inline-flex", alignItems: "center" }}
            >
              Request Full Access
            </a>
          </div>

          {/* Owner login — subtle link */}
          <div style={{ marginTop: 32 }}>
            <button
              onClick={() => setShowUnlockModal(true)}
              style={{ background: "none", border: "none", color: "#475569", fontSize: 12, cursor: "pointer", textDecoration: "underline", fontFamily: "inherit" }}
            >
              Owner login
            </button>
          </div>
        </div>

        {/* Unlock modal (owner) */}
        {showUnlockModal && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.85)", backdropFilter: "blur(4px)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
            <div style={{ background: "#fff", borderRadius: 20, padding: "44px 48px", maxWidth: 420, width: "100%", textAlign: "center", boxShadow: "0 25px 60px rgba(0,0,0,0.4)" }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>🔑</div>
              <h2 style={{ margin: "0 0 8px", fontSize: 22, fontWeight: 800, color: "#0f172a" }}>Owner Access</h2>
              <p style={{ margin: "0 0 28px", fontSize: 14, color: "#64748b", lineHeight: 1.6 }}>Enter your access code to unlock the full platform.</p>
              <input type="password" placeholder="Access code" value={unlockCode} autoFocus
                onChange={e => setUnlockCode(e.target.value)} onKeyDown={e => e.key === "Enter" && tryUnlock()}
                style={{ width: "100%", padding: "13px 16px", border: `2px solid ${unlockError ? "#dc2626" : "#e2e8f0"}`, borderRadius: 10, fontSize: 16, outline: "none", marginBottom: 14, boxSizing: "border-box", fontFamily: "monospace", letterSpacing: "0.15em", textAlign: "center", background: unlockError ? "#fef2f2" : "#fff" }} />
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => { setShowUnlockModal(false); setUnlockCode(""); }} style={{ flex: 1, padding: 13, borderRadius: 10, border: "1px solid #e2e8f0", background: "#f8fafc", color: "#64748b", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>Cancel</button>
                <button onClick={tryUnlock} style={{ flex: 2, padding: 13, borderRadius: 10, border: "none", background: "#0f172a", color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Unlock →</button>
              </div>
              {unlockError && <p style={{ color: "#dc2626", fontSize: 13, marginTop: 12 }}>Incorrect code — please try again.</p>}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      onContextMenu={!unlocked && !isLocal ? e => e.preventDefault() : undefined}
      style={{ minHeight: "100vh", background: "#f8fafc", fontFamily: "'Inter','Segoe UI',sans-serif",
        userSelect: !unlocked && !isLocal ? "none" : undefined,
      }}>

      {/* Preview mode banner */}
      {PREVIEW_MODE && (
        <div style={{ background: "#0f172a", color: "#94a3b8", fontSize: 11, fontWeight: 600, textAlign: "center", padding: "6px 16px", letterSpacing: "0.05em" }}>
          📖 PREVIEW — Content protected · Contact Preeti to discuss full platform access
        </div>
      )}

      {/* Visitor mode banner — shown when visitor access but not owner */}
      {visitorAccess && !unlocked && !PREVIEW_MODE && (
        <div style={{ pointerEvents: "auto", userSelect: "text", background: "#eff6ff", borderBottom: "1px solid #bfdbfe", padding: "10px 32px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <div style={{ fontSize: 11, color: "#1e40af", fontWeight: 400 }}>
            Preview · Policy Grid open · Enter code for full access
          </div>
          <a href="https://www.linkedin.com/in/preetilal/" target="_blank" rel="noopener noreferrer"
            style={{ fontSize: 12, fontWeight: 700, color: "#2563eb", textDecoration: "none", background: "#dbeafe", padding: "5px 14px", borderRadius: 20, border: "1px solid #bfdbfe" }}>
            Request Full Access →
          </a>
        </div>
      )}

      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)", padding: "32px 32px 20px", color: "#fff" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 16 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#94a3b8", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 8 }}>AI Ethics & Governance Intelligence</div>
              <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>Global AI Policy Tracker</h1>
              <p style={{ margin: "8px 0 0", color: "#94a3b8", fontSize: 14 }}>Policy grid with clause-level detail · Four-pillar framework · Bias, gender & compliance analysis · Export</p>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              {unlocked && !PREVIEW_MODE && <button onClick={() => exportToCSV(filtered)} style={{ background: "#fff", color: "#0f172a", border: "none", borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>Export CSV</button>}
              {!PREVIEW_MODE && <button onClick={() => window.print()} style={{ background: "#6366f1", color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>Print / PDF</button>}
            </div>
          </div>

          {/* Stats */}
          <div style={{ display: "flex", gap: 28, marginTop: 20, flexWrap: "wrap" }}>
            {[
              { label: "Policies", value: POLICIES.length },
              { label: "Total Clauses", value: POLICIES.reduce((s, p) => s + p.clauses.length, 0) },
              { label: "Pillars Tracked", value: PILLARS.length },
              { label: "Industries", value: new Set(POLICIES.flatMap(p => p.industries)).size },
            ].map(s => (
              <div key={s.label}>
                <div style={{ fontSize: 24, fontWeight: 800, color: "#818cf8" }}>{s.value}</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sticky Tab Nav */}
      <div className="no-print" style={{ position: "sticky", top: 57, zIndex: 1000, background: "#0f172a", borderBottom: "2px solid #1e293b" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 32px", display: "flex", gap: 4, alignItems: "stretch" }}>
          {[
            { id: "policies",   label: "📋 Policy Grid",          locked: false },
            { id: "radar",      label: "📡 Regulatory Radar",      locked: !unlocked },
            { id: "topics",     label: "🧭 Topics Framework",      locked: !unlocked },
            { id: "digests",    label: "📖 Policy Digests",        locked: !unlocked },
            { id: "navigator",  label: "🗺 Framework Navigator",   locked: !unlocked },
            { id: "grc-bridge", label: "🔗 GRC Bridge",            locked: !unlocked },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => tab.locked ? setShowUnlockModal(true) : setView(tab.id)}
              onContextMenu={e => e.preventDefault()}
              style={{ background: view === tab.id ? "#fff" : "transparent", color: view === tab.id ? "#0f172a" : (tab.locked ? "#475569" : "#94a3b8"), border: "none", borderRadius: "8px 8px 0 0", padding: "8px 20px", cursor: tab.locked ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600, transition: "all 0.15s", display: "flex", alignItems: "center", gap: 5, opacity: tab.locked ? 0.6 : 1 }}
            >
              {tab.label}
              {tab.locked && <span style={{ fontSize: 10 }}>🔒</span>}
            </button>
          ))}
          {/* Client Workbook link — only for unlocked users */}
          {unlocked && (
            <button
              onClick={() => navigate("/client-discovery")}
              style={{ marginLeft: "auto", background: "transparent", color: "#94a3b8", border: "1px solid #334155", borderRadius: "8px 8px 0 0", padding: "6px 16px", fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 6 }}
            >
              📓 Client Workbook
            </button>
          )}
          {/* Global search — right side */}
          <div style={{ marginLeft: unlocked ? 8 : "auto", display: "flex", alignItems: "center", padding: "6px 0", position: "relative" }}>
            <input
              value={globalSearch}
              onChange={e => { setGlobalSearch(e.target.value); setShowGlobalResults(true); }}
              onFocus={() => setShowGlobalResults(true)}
              onBlur={() => setTimeout(() => setShowGlobalResults(false), 180)}
              placeholder="🔍 Search frameworks…"
              style={{ padding: "6px 12px", border: "1px solid #334155", borderRadius: 8, fontSize: 12, background: "#1e293b", color: "#f1f5f9", outline: "none", width: 210 }}
            />
            {showGlobalResults && globalSearch.trim().length > 1 && (
              <div style={{ position: "absolute", top: "100%", right: 0, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, boxShadow: "0 8px 24px rgba(0,0,0,0.15)", zIndex: 2000, width: 360, maxHeight: 380, overflowY: "auto" }}>
                {globalResults.length === 0 ? (
                  <div style={{ padding: "16px 18px", fontSize: 13, color: "#94a3b8" }}>No matches for "{globalSearch}"</div>
                ) : (
                  <>
                    {["policy","grc"].map(type => {
                      const group = globalResults.filter(r => r.type === type);
                      if (!group.length) return null;
                      return (
                        <div key={type}>
                          <div style={{ padding: "8px 14px 4px", fontSize: 10, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.08em", background: "#f8fafc", borderBottom: "1px solid #f1f5f9" }}>
                            {type === "policy" ? "AI Governance Frameworks" : "GRC / IT Frameworks"}
                          </div>
                          {group.map(r => (
                            <button
                              key={r.id}
                              onMouseDown={() => {
                                if (r.type === "policy") {
                                  unlocked ? setSelected(r.item) : setShowUnlockModal(true);
                                } else {
                                  unlocked ? setView("grc-bridge") : setShowUnlockModal(true);
                                }
                                setGlobalSearch(""); setShowGlobalResults(false);
                              }}
                              style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "10px 14px", background: "none", border: "none", borderBottom: "1px solid #f8fafc", cursor: "pointer", textAlign: "left" }}
                            >
                              <span style={{ fontSize: 18 }}>{r.emoji}</span>
                              <div>
                                <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a" }}><HL text={r.label} q={globalSearch} /></div>
                                <div style={{ fontSize: 11, color: "#64748b" }}><HL text={r.sub} q={globalSearch} /></div>
                              </div>
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Unlock modal */}
      {showUnlockModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.75)", backdropFilter: "blur(4px)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ background: "#fff", borderRadius: 20, padding: "44px 48px", maxWidth: 420, width: "100%", textAlign: "center", boxShadow: "0 25px 60px rgba(0,0,0,0.3)" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🔒</div>
            <h2 style={{ margin: "0 0 8px", fontSize: 22, fontWeight: 800, color: "#0f172a" }}>Restricted Access</h2>
            <p style={{ margin: "0 0 28px", fontSize: 14, color: "#64748b", lineHeight: 1.6 }}>Enter your access code to unlock all tabs.</p>
            <input type="password" placeholder="Access code" value={unlockCode} autoFocus
              onChange={e => setUnlockCode(e.target.value)} onKeyDown={e => e.key === "Enter" && tryUnlock()}
              style={{ width: "100%", padding: "13px 16px", border: `2px solid ${unlockError ? "#dc2626" : "#e2e8f0"}`, borderRadius: 10, fontSize: 16, outline: "none", marginBottom: 14, boxSizing: "border-box", fontFamily: "monospace", letterSpacing: "0.15em", textAlign: "center", background: unlockError ? "#fef2f2" : "#fff" }} />
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => { setShowUnlockModal(false); setUnlockCode(""); }} style={{ flex: 1, padding: 13, borderRadius: 10, border: "1px solid #e2e8f0", background: "#f8fafc", color: "#64748b", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>Cancel</button>
              <button onClick={tryUnlock} style={{ flex: 2, padding: 13, borderRadius: 10, border: "none", background: "#0f172a", color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Unlock →</button>
            </div>
            {unlockError && <p style={{ color: "#dc2626", fontSize: 13, marginTop: 12 }}>Incorrect code — please try again.</p>}
          </div>
        </div>
      )}

      {/* Lock / unlock floating button */}
      <button onClick={unlocked ? doLock : () => setShowUnlockModal(true)} title={unlocked ? "Lock page" : "Unlock page"}
        style={{ position: "fixed", bottom: 24, right: 24, zIndex: 1000, background: "#0f172a", color: "#fff", border: "none", borderRadius: 50, width: 44, height: 44, fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 16px rgba(0,0,0,0.25)", opacity: 0.7 }}>
        {unlocked ? "🔓" : "🔒"}
      </button>

      {/* Tab content — locked tabs show blurred teaser */}
      {view !== "policies" && !unlocked ? (
        <div style={{ position: "relative" }}>
          <div style={{ filter: "blur(7px)", pointerEvents: "none", userSelect: "none", opacity: 0.55, maxHeight: 480, overflow: "hidden" }}>
            {view === "radar"      ? <RegulatoryRadarTab policies={POLICIES} onSelectPolicy={() => {}} /> :
             view === "digests"    ? <PolicyDigestGrid policies={POLICIES} onSelect={() => {}} /> :
             view === "topics"     ? <TopicsView onSelectPolicy={() => {}} /> :
             view === "navigator"  ? <FrameworkNavigatorTab policies={POLICIES} onSelectPolicy={() => {}} /> :
                                     <GRCBridgeTab onSelectAIPolicy={() => {}} />}
          </div>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: 80, background: "linear-gradient(to bottom, transparent 30%, rgba(255,255,255,0.85) 70%)" }}>
            <div style={{ background: "#fff", borderRadius: 20, padding: "36px 44px", textAlign: "center", boxShadow: "0 8px 40px rgba(0,0,0,0.18)", maxWidth: 380 }}>
              <div style={{ fontSize: 40, marginBottom: 14 }}>🔒</div>
              <h3 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 800, color: "#0f172a" }}>Unlock to explore</h3>
              <p style={{ margin: "0 0 22px", fontSize: 13, color: "#64748b", lineHeight: 1.6 }}>This section is available for authorised users.<br />Enter your access code to read the full content.</p>
              <button onClick={() => setShowUnlockModal(true)}
                style={{ background: "#0f172a", color: "#fff", border: "none", borderRadius: 10, padding: "12px 32px", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                Enter access code →
              </button>
            </div>
          </div>
        </div>
      ) : view === "radar" ? (
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "32px 24px" }}>
          <RegulatoryRadarTab policies={POLICIES} onSelectPolicy={pol => setSelected(pol)} />
        </div>
      ) : view === "digests" ? (
        <PolicyDigestGrid policies={POLICIES} onSelect={pol => setSelectedDigest(pol)} />
      ) : view === "topics" ? (
        <TopicsView onSelectPolicy={pol => setSelected(pol)} />
      ) : view === "navigator" ? (
        <FrameworkNavigatorTab policies={POLICIES} onSelectPolicy={pol => setSelected(pol)} />
      ) : view === "grc-bridge" ? (
        <GRCBridgeTab onSelectAIPolicy={pol => setSelected(pol)} />
      ) : (
        <>
          {/* Filters */}
          <div style={{ position: "sticky", top: 101, zIndex: 900, background: "#fff", borderBottom: "1px solid #e2e8f0", padding: "14px 32px" }}>
            <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search policies, industries..." style={{ flex: 1, minWidth: 240, padding: "8px 14px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 13, outline: "none" }} />
              <select value={filterType} onChange={e => setFilterType(e.target.value)} style={{ padding: "8px 12px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 13, background: "#fff" }}>
                {types.map(t => <option key={t}>{t}</option>)}
              </select>
              <select value={filterGeo} onChange={e => setFilterGeo(e.target.value)} style={{ padding: "8px 12px", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 13, background: "#fff" }}>
                {geos.map(g => <option key={g}>{g}</option>)}
              </select>
              <span style={{ fontSize: 12, color: "#94a3b8" }}>{filtered.length} of {POLICIES.length} policies</span>
            </div>
          </div>

          {/* Policy Grid */}
          <div style={{ maxWidth: 1200, margin: "0 auto", padding: "28px 32px" }}>
            {/* Visitor preview: show first 2 policies, lock the rest */}
            {!unlocked && filtered.length > 2 && (
              <div style={{ marginBottom: 16, padding: "8px 14px", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10, fontSize: 13, color: "#1e40af", display: "flex", alignItems: "center", gap: 8 }}>
                <span>📋</span>
                <span>Showing <strong>2 of {filtered.length}</strong> policies in preview. <button onClick={() => setShowUnlockModal(true)} style={{ background: "none", border: "none", color: "#2563eb", fontWeight: 700, cursor: "pointer", fontSize: 13, padding: 0 }}>Unlock to see all →</button></span>
              </div>
            )}
            <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fill, minmax(520px, 1fr))" }}>
              {(unlocked ? filtered : filtered.slice(0, 2)).map(p => {
                const pillarCoverage = POLICY_PILLAR_MAP[p.id] || [];
                return (
                  <div key={p.id} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                    {/* Card Header */}
                    <div style={{ background: p.color.bg, borderBottom: `1px solid ${p.color.border}`, padding: "16px 20px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                        <span style={{ fontSize: 26 }}>{p.emoji}</span>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}><HL text={p.name} q={search} /></h2>
                            <span style={{ background: p.color.badge, color: p.color.text, border: `1px solid ${p.color.border}`, borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 600 }}>{p.type}</span>
                          </div>
                          <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{p.geography} · {p.yearReleased} · Updated {p.latestUpdateDate}</div>
                        </div>
                      </div>
                    </div>

                    <div style={{ padding: "16px 20px", flex: 1, display: "flex", flexDirection: "column", gap: 14 }}>
                      <p style={{ margin: 0, fontSize: 13, color: "#475569", lineHeight: 1.65 }}><HL text={p.summary} q={search} /></p>

                      {/* Pillar Coverage */}
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Pillar Coverage</div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {pillarCoverage.map(m => {
                            const pl = PILLAR_LOOKUP[m.pillar];
                            return pl ? (
                              <span key={m.pillar} style={{ background: pl.color.badge, color: pl.color.text, border: `1px solid ${pl.color.border}`, borderRadius: 20, padding: "3px 10px", fontSize: 11, fontWeight: 600 }}>
                                {pl.emoji} {pl.label} {m.strength === "Primary" ? "●" : "○"}
                              </span>
                            ) : null;
                          })}
                        </div>
                        <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 4 }}>● Primary  ○ Secondary</div>
                      </div>

                      {/* Latest update */}
                      <div style={{ background: "#fefce8", border: "1px solid #fef08a", borderRadius: 8, padding: "8px 12px" }}>
                        <div style={{ fontSize: 10, fontWeight: 700, color: "#a16207", textTransform: "uppercase", letterSpacing: "0.05em" }}>Latest Update</div>
                        <p style={{ margin: "4px 0 0", fontSize: 12, color: "#334155", lineHeight: 1.6 }}>{p.latestUpdateSummary}</p>
                      </div>

                      {/* Industries */}
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "#64748b", marginBottom: 6 }}>Industries</div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {p.industries.slice(0, 5).map(ind => (
                            <span key={ind} style={{ background: p.color.badge, color: p.color.text, border: `1px solid ${p.color.border}`, borderRadius: 20, padding: "2px 10px", fontSize: 11 }}>{ind}</span>
                          ))}
                          {p.industries.length > 5 && <span style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0", borderRadius: 20, padding: "2px 10px", fontSize: 11 }}>+{p.industries.length - 5} more</span>}
                        </div>
                      </div>
                    </div>

                    <div style={{ padding: "12px 20px", borderTop: "1px solid #f1f5f9", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 12, color: "#94a3b8" }}>{p.clauses.length} clauses with pillar, bias & gender detail</span>
                      <div style={{ display: "flex", gap: 8 }}>
                        {unlocked && IMPLEMENTATION_GUIDES[p.id] && (
                          <button onClick={() => setSelectedGuide(p)} style={{ background: "#f0fdf4", color: "#166534", border: "1px solid #bbf7d0", borderRadius: 8, padding: "8px 14px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
                            Client Discovery →
                          </button>
                        )}
                        <button
                          onClick={() => unlocked ? setSelected(p) : setShowUnlockModal(true)}
                          style={{ background: unlocked ? "#0f172a" : "#64748b", color: "#fff", border: "none", borderRadius: 8, padding: "8px 18px", cursor: unlocked ? "pointer" : "not-allowed", fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}
                        >
                          {unlocked ? "View Detail →" : "🔒 View Detail"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Blurred teaser for remaining locked policies */}
            {!unlocked && filtered.length > 2 && (
              <div style={{ position: "relative", marginTop: 20 }}>
                <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fill, minmax(520px, 1fr))", filter: "blur(5px)", pointerEvents: "none", userSelect: "none", opacity: 0.5, maxHeight: 200, overflow: "hidden" }}>
                  {filtered.slice(2, 4).map(p => (
                    <div key={p.id} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: "20px", height: 180 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                        <span style={{ fontSize: 26 }}>{p.emoji}</span>
                        <div>
                          <div style={{ fontSize: 16, fontWeight: 700, color: "#0f172a" }}>{p.name}</div>
                          <div style={{ fontSize: 12, color: "#64748b" }}>{p.geography}</div>
                        </div>
                      </div>
                      <p style={{ fontSize: 13, color: "#475569", lineHeight: 1.6, margin: 0 }}>{p.summary}</p>
                    </div>
                  ))}
                </div>
                <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(to bottom, transparent, rgba(248,250,252,0.9))" }}>
                  <button onClick={() => setShowUnlockModal(true)} style={{ background: "#0f172a", color: "#fff", border: "none", borderRadius: 12, padding: "12px 28px", fontSize: 14, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 20px rgba(0,0,0,0.2)" }}>
                    🔓 Unlock {filtered.length - 2} more {filtered.length - 2 === 1 ? "policy" : "policies"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Acronym Glossary */}
      <AcronymGlossary />

      <div style={{ textAlign: "center", padding: "20px 32px", borderTop: "1px solid #e2e8f0", color: "#94a3b8", fontSize: 12 }}>
        AI Ethics & Governance Tracker · March 2026 · Reference only — consult legal counsel for compliance decisions
      </div>
    </div>
  );
}
