// Common tasks people can start from. Taken from the "Examples" tab of the Excel register.
// Every score here is an invented starting estimate; the tool labels it as one until someone confirms it.
import type { Scores } from "./capabilityDebt";

export type Template = { sector: string; task: string; skill: string; owner: string; scores: Scores; action: string };

const t = (sector: string, task: string, skill: string, owner: string, c: number, r: number, b: number, action: string): Template =>
  ({ sector, task, skill, owner, scores: { criticality: c, rust: r, backup: b } as Scores, action });

export const TEMPLATES: Template[] = [
  t("Any team", "Meeting notes", "Summarising a discussion", "Team lead", 1, 2, 1, "Practice time"),
  t("Customer support", "Support ticket triage", "Finding the root cause", "Support team lead", 3, 2, 3, "Practice time"),
  t("Customer success", "Churn prediction", "Reading account health", "Customer success lead", 2, 3, 2, "Practice time"),
  t("Finance", "AML alert review", "Judging a suspicious pattern", "Financial crime lead", 3, 2, 2, "Rotation"),
  t("Finance", "Credit decision support", "Judging an application by hand", "Credit risk lead", 3, 3, 3, "Shadowing"),
  t("Finance", "Fraud alert scoring", "Reading a transaction pattern", "Fraud operations lead", 3, 3, 2, "Practice time"),
  t("Healthcare", "Clinical note drafting", "Taking and writing a full history", "Practice lead", 3, 2, 2, "Practice time"),
  t("Healthcare", "Polyp detection in colonoscopy", "Spotting it unaided", "Clinical lead", 3, 2, 1, "Practice time"),
  t("HR", "CV screening", "Judging fit and noticing unfair patterns", "Talent lead", 3, 3, 1, "Practice time"),
  t("Legal", "Contract review", "Spotting a risky clause", "Head of legal", 3, 2, 3, "Shadowing"),
  t("Marketing", "First-draft copy", "Writing from a blank page", "Content lead", 1, 3, 2, "Practice time"),
  t("Operations", "Demand forecasting", "Building a forecast from raw data", "Planning lead", 2, 3, 3, "Written know-how"),
  t("Security", "Phishing triage", "Reading headers and links", "Security operations lead", 3, 2, 2, "Rotation"),
  t("Security", "Security code review", "Spotting a flaw by reading", "Security lead", 3, 3, 2, "Practice time"),
  t("Software", "Code generation", "Writing and debugging without an assistant", "Engineering manager", 2, 2, 1, "Practice time"),
  t("Software", "Incident response", "Debugging under pressure", "On-call lead", 3, 1, 2, "Shadowing"),
];

export const SECTORS = [...new Set(TEMPLATES.map((x) => x.sector))];
