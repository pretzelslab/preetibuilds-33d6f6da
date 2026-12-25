import ScrollControl from "@/components/ScrollControl";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { useEffect } from "react";
import GoogleAnalyticsLoader from "@/components/GoogleAnalyticsLoader";
import Index from "./pages/Index";
import MedLog from "./pages/MedLog";
import GTMTechStack from "./pages/GTMTechStack";
import NotFound from "./pages/NotFound";
import Research from "./pages/Research";
import AIGovernance from "./pages/AIGovernance";
import ProductIntelligence from "./pages/ProductIntelligence";
import ClientDiscovery from "./pages/ClientDiscovery";
import MelodicShowcase from "./pages/MelodicShowcase";
import AIReadinessAssessment from "./pages/AIReadinessAssessment";
import AlgorithmicFairnessAuditor from "./pages/AlgorithmicFairnessAuditor";
import CarbonFairnessFrontier from "./pages/CarbonFairnessFrontier";
import CarbonDepth from "./pages/CarbonDepth";
import ComplianceAgent from "./pages/ComplianceAgent";
import SustainabilityStandards from "./pages/SustainabilityStandards";
import SustainabilityFramework from "./pages/SustainabilityFramework";
import Admin from "./pages/Admin";
import AIWebinar from "./pages/AIWebinar";
import PrivacyAuditor from "./pages/PrivacyAuditor";
import LLMSafetyEval from "./pages/LLMSafetyEval";
import CarbonTimeTravel from "./pages/CarbonTimeTravel";
import AgentHijacking from "./pages/AgentHijacking";
import AgentDrift from "./pages/AgentDrift";
import CarbonRouter from "./pages/CarbonRouter";
import WinLossIntelligence from "./pages/WinLossIntelligence";
import ResearchLab from "./pages/ResearchLab";
import HumanEvolution from "./pages/HumanEvolution";
import AIPlatform from "./pages/AIPlatform";
import Owner from "./pages/Owner";
import GeoPipeline from "./pages/GeoPipeline";
import GtmAiReadiness from "./pages/GtmAiReadiness";
import AiValueLab from "./pages/AiValueLab";
import CrisisRealismGap from "./pages/CrisisRealismGap";
import CapabilityDebt from "./pages/CapabilityDebt";
import TaskHandover from "./pages/TaskHandover";

const queryClient = new QueryClient();

const ROUTE_TITLES: Record<string, string> = {
  "/":                    "Preeti Builds",
  "/medlog":              "MedLog | Preeti Builds",
  "/ai-governance":       "AI Governance Tracker | Preeti Builds",
  "/client-discovery":    "Client Discovery Workbook | Preeti Builds",
  "/gtm-techstack":       "GTM Tech Stack | Preeti Builds",
  "/product-intelligence":"Product Intelligence | Preeti Builds",
  "/research":            "Applied Research & Engineering | Preeti Builds",
  "/melodic-framework":        "Melodic Framework (Raaga) | Preeti Builds",
  "/ai-readiness":             "AI Readiness Assessment | Preeti Builds",
  "/algorithmic-fairness":      "Algorithmic Fairness Auditor | Preeti Builds",
  "/carbon-fairness":           "Carbon-Fairness Efficiency Frontier | Preeti Builds",
  "/carbon-depth":              "AI Carbon Footprint Calculator | Preeti Builds",
  "/compliance-agent":          "AI Compliance Monitoring Agent | Preeti Builds",
  "/sustainability-standards":  "AI Sustainability Standards Tracker | Preeti Builds",
  "/sustainability-framework":  "AI Sustainability Disclosure Framework | Preeti Builds",
  "/admin":                     "Admin | Preeti Builds",
  "/ai-sustainability-webinar": "AI Sustainability Webinar | Preeti Builds",
  "/privacy-auditor":           "Privacy Impact Auditor | Preeti Builds",
  "/safety-eval":               "LLM Safety Eval Framework | Preeti Builds",
  "/carbon-time-travel":        "Carbon Time Travel | Preeti Builds",
  "/agent-hijacking":           "Agent Goal Hijacking Demo | Preeti Builds",
  "/agent-drift":               "Rogue Agent & Goal Drift Detector | Preeti Builds",
  "/carbon-router":             "Carbon-Aware LLM Inference Router | Preeti Builds",
  "/win-loss-intelligence":    "Win/Loss Intelligence | Preeti Builds",
  "/research-lab":             "Research & Ventures | Preeti Builds",
  "/human-evolution":          "Human Evolution in the Age of AI | Preeti Builds",
  "/ai-platform":              "AI Platform Engineering Lab | Preeti Builds",
  "/owner":                    "Owner Access | Preeti Builds",
  "/geo-pipeline":             "Geo Pipeline: QGIS + Python | Preeti Builds",
  "/gtm-ai-readiness":         "CRM Data Readiness Scan | Preeti Builds",
  "/ai-value-lab":             "AI Value Lab | Preeti Builds",
  "/crisis-realism-gap":       "Crisis Realism Gap | Preeti Builds",
  "/capability-debt":          "Capability Debt Register | Preeti Builds",
  "/task-handover":            "Human-AI Task Handover Check | Preeti Builds",
};

const RouteTitle = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = ROUTE_TITLES[pathname] ?? "Preeti Builds";
    // Scroll to top on every route change (unless returning to / which has hash anchors)
    if (pathname !== "/") window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
};

const CopyProtection = () => {
  useEffect(() => {
    if (import.meta.env.DEV) {
      document.body.classList.add("dev-mode");
      return () => document.body.classList.remove("dev-mode");
    }
    const prevent = (e: Event) => e.preventDefault();
    document.addEventListener("copy", prevent);
    document.addEventListener("cut", prevent);
    document.body.classList.add("no-copy");
    return () => {
      document.removeEventListener("copy", prevent);
      document.removeEventListener("cut", prevent);
      document.body.classList.remove("no-copy");
    };
  }, []);
  return null;
};

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <RouteTitle />
          <CopyProtection />
          <GoogleAnalyticsLoader />
          <ScrollControl />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/medlog" element={<MedLog />} />
            <Route path="/gtm-techstack" element={<GTMTechStack />} />
            <Route path="/research" element={<Research />} />
            <Route path="/ai-governance" element={<AIGovernance />} />
            <Route path="/product-intelligence" element={<ProductIntelligence />} />
            <Route path="/client-discovery" element={<ClientDiscovery />} />
            <Route path="/melodic-framework" element={<MelodicShowcase />} />
            <Route path="/ai-readiness" element={<AIReadinessAssessment />} />
            <Route path="/algorithmic-fairness" element={<AlgorithmicFairnessAuditor />} />
            <Route path="/carbon-fairness" element={<CarbonFairnessFrontier />} />
            <Route path="/carbon-depth" element={<CarbonDepth />} />
            <Route path="/compliance-agent" element={<ComplianceAgent />} />
            <Route path="/sustainability-standards" element={<SustainabilityStandards />} />
            <Route path="/sustainability-framework" element={<SustainabilityFramework />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/ai-sustainability-webinar" element={<AIWebinar />} />
            <Route path="/privacy-auditor" element={<PrivacyAuditor />} />
            <Route path="/safety-eval" element={<LLMSafetyEval />} />
            <Route path="/carbon-time-travel" element={<CarbonTimeTravel />} />
            <Route path="/agent-hijacking" element={<AgentHijacking />} />
            <Route path="/agent-drift" element={<AgentDrift />} />
            <Route path="/carbon-router" element={<CarbonRouter />} />
            <Route path="/win-loss-intelligence" element={<WinLossIntelligence />} />
            <Route path="/research-lab" element={<ResearchLab />} />
            <Route path="/human-evolution" element={<HumanEvolution />} />
            <Route path="/ai-platform" element={<AIPlatform />} />
            <Route path="/owner" element={<Owner />} />
            <Route path="/geo-pipeline" element={<GeoPipeline />} />
            <Route path="/gtm-ai-readiness" element={<GtmAiReadiness />} />
            <Route path="/ai-value-lab" element={<AiValueLab />} />
            <Route path="/crisis-realism-gap" element={<CrisisRealismGap />} />
            <Route path="/capability-debt" element={<CapabilityDebt />} />
            <Route path="/task-handover" element={<TaskHandover />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
