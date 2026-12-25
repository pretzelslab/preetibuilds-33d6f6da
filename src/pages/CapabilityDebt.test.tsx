import { existsSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CapabilityDebt from "./CapabilityDebt";
import { bandFor } from "@/lib/capabilityDebt";
import { TEMPLATES } from "@/lib/capabilityDebtTemplates";
import { ACTIONS, STORAGE_KEY, applyDrill, buildWorkbook, createTask, daysFromNow, executiveSummary, parseTasks, sampleTasks, scoreOf, summarise, withPlan } from "@/lib/capabilityDebtRegister";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const open = () => render(<MemoryRouter><CapabilityDebt /></MemoryRouter>);
const tab = (name: RegExp) => fireEvent.mouseDown(screen.getByRole("tab", { name }), { button: 0 });
const choose = (name: RegExp) => fireEvent.click(screen.getByRole("radio", { name }));

describe("register rules", () => {
  const task = () => createTask({ task: "T", owner: "O", scores: { criticality: 3, rust: 2, backup: 3 }, drillDate: daysFromNow(-1) });
  const drill = { date: daysFromNow(0), note: "", nextDate: daysFromNow(90) };

  it("bands match the Excel register at their edges", () => {
    expect([1, 8, 9, 12, 18, 27].map(bandFor)).toEqual(["Accept", "Accept", "Watch", "Watch", "Act now", "Act now"]);
  });

  it("a passed drill resets Rust and suggests upskilling", () => {
    const t = applyDrill(task(), { ...drill, result: "met", backup: 2 });
    expect(t.scores).toEqual({ criticality: 3, rust: 1, backup: 2 });
    expect(t.drills[0]).toMatchObject({ before: 18, after: 6, decision: "Upskill" });
  });

  it("a missed drill keeps Rust and suggests a refresh; nobody finishing means no backup", () => {
    expect(applyDrill(task(), { ...drill, result: "late", backup: 1 }).scores).toEqual({ criticality: 3, rust: 2, backup: 1 });
    const failed = applyDrill(task(), { ...drill, result: "failed", backup: 1 });
    expect(failed.scores.backup).toBe(3);
    expect(failed.drills[0].decision).toBe("Refresh");
  });

  it("retired skills leave the totals", () => {
    const retired = { ...task(), retired: { date: daysFromNow(0), reason: "" } };
    expect(summarise([task(), retired])).toMatchObject({ active: 1, actNow: 1, overdue: 1, reskill: 1 });
  });

  it("damaged saved data never breaks the page", () => {
    expect(parseTasks("not json")).toBeNull();
    expect(parseTasks('{"a":1}')).toBeNull();
    const [t] = parseTasks('[{"task":5,"scores":{"rust":9,"backup":2},"drills":"x"},null]')!;
    expect(t).toMatchObject({ task: "", scores: { backup: 2 }, drills: [] });
  });

  it("damaged drill records are dropped or cleaned, and good ones kept", () => {
    const good = { date: "2026-12-01", result: "met", note: "ok", before: 18, after: 6, decision: "Upskill" };
    const drills = [good, { ...good, note: { x: 1 } }, { ...good, before: {} }, { ...good, decision: 7 }, null];
    const [t] = parseTasks(JSON.stringify([{ task: "A", drills }]))!;
    expect(t.drills).toEqual([good, { ...good, note: "" }]);
  });

  it("the export keeps live formulas and every sheet", () => {
    const wb = buildWorkbook([...sampleTasks(), createTask({ task: "=1+1" })]);
    expect(wb.SheetNames).toEqual(["Executive summary", "Register", "Drill log", "Totals"]);
    expect(wb.Sheets.Register.F2).toMatchObject({ v: 18, f: 'IF(COUNT(C2:E2)<3,"",C2*D2*E2)' });
    expect(wb.Sheets.Register.A5).toMatchObject({ t: "s", v: "=1+1" });
  });
});

describe("templates and executive summary", () => {
  it("every template is unique, complete and uses a real action", () => {
    expect(new Set(TEMPLATES.map((t) => t.task)).size).toBe(TEMPLATES.length);
    TEMPLATES.forEach((t) => expect(ACTIONS.map((a) => a.name)).toContain(t.action));
  });

  it("a suggested plan never overwrites what someone chose", () => {
    const scores = { criticality: 3, rust: 1, backup: 3 } as const;
    expect(withPlan(createTask({ scores }))).toMatchObject({ action: "Shadowing", drillDate: daysFromNow(60) });
    expect(withPlan(createTask({ scores, action: "Rotation", drillDate: "2027-05-01" }))).toMatchObject({ action: "Rotation", drillDate: "2027-05-01" });
  });

  it("asks for an owner and date, flags overdue drills, and is honest about evidence", () => {
    expect(executiveSummary([createTask({ task: "X" })])).toBeNull();
    const scores = { criticality: 3, rust: 3, backup: 3 } as const;
    const e = executiveSummary([createTask({ task: "A", scores }), createTask({ task: "B", owner: "Jo", scores, drillDate: daysFromNow(-3), estimated: true })])!;
    expect(e.headline).toBe("2 of 2 scored tasks need action this quarter.");
    expect(e.decisions).toEqual(["Name an owner for A.", "Book a drill for A.", `Run the overdue drill for B, due ${daysFromNow(-3)}.`]);
    expect(e).toMatchObject({ confidence: "Low", confidenceWhy: "0 of 2 scores are backed by a drill, and 1 is still a starting estimate." });
  });
});

describe("Capability Debt page", () => {
  it("prefills a common task, and scoring it confirms the estimate", () => {
    open();
    fireEvent.change(screen.getByLabelText(/Start from a common task/), { target: { value: "Contract review" } });
    const form = screen.getByRole("button", { name: /Add task/ }).closest("form")!;
    expect((within(form).getByLabelText("Skill behind it") as HTMLInputElement).value).toBe("Spotting a risky clause");
    fireEvent.submit(form);
    const saved = () => parseTasks(localStorage.getItem(STORAGE_KEY))![0];
    expect(saved()).toMatchObject({ task: "Contract review", owner: "Head of legal", action: "Shadowing", estimated: true, drillDate: daysFromNow(30) });
    fireEvent.change(screen.getAllByLabelText("Rust")[0], { target: { value: "1" } });
    expect(saved()).toMatchObject({ estimated: false, scores: { rust: 1 } });
  });


  it("adds, scores and saves a task", () => {
    open();
    const form = screen.getByRole("button", { name: /Add task/ }).closest("form")!;
    fireEvent.change(within(form).getByLabelText("Task AI now does"), { target: { value: "Invoice matching" } });
    fireEvent.submit(form);
    tab(/Score/);
    expect(screen.getByRole("button", { name: "Invoice matching (to score)" }).getAttribute("aria-pressed")).toBe("true");
    choose(/Safety, money/);
    choose(/Within the past year/);
    choose(/One person or nobody/);
    expect(screen.getByRole("status").textContent).toContain("18 of 27");
    expect(scoreOf(parseTasks(localStorage.getItem(STORAGE_KEY))![0])).toBe(18);
  });

  it("logs a drill and shows the next move", () => {
    open();
    tab(/Drill/);
    fireEvent.change(screen.getByLabelText("Task"), { target: { value: parseTasks(localStorage.getItem(STORAGE_KEY))![0].id } });
    const save = screen.getByRole("button", { name: "Save drill result" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    choose(/still rely on it/);
    choose(/Met the bar without AI/);
    choose(/A few people/);
    fireEvent.click(save);
    expect(screen.getByRole("status").textContent).toContain("Upskill");
    expect(screen.getByRole("status").textContent).toContain("18 before, 6 now");
  });

  it("clears sample rows, keeps renamed ones, and can undo", () => {
    open();
    fireEvent.change(screen.getByDisplayValue("Incident response"), { target: { value: "Our outages" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear the sample rows" }));
    expect(parseTasks(localStorage.getItem(STORAGE_KEY))!.map((t) => t.task)).toEqual(["Our outages"]);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(parseTasks(localStorage.getItem(STORAGE_KEY))).toHaveLength(3);
  });

  it("every tab works with an empty register", () => {
    localStorage.setItem(STORAGE_KEY, "[]");
    open();
    [/Score/, /Pay down/, /Drill/, /Report/].forEach(tab);
    expect(screen.getByText(/Score at least one task/)).toBeTruthy();
  });

  it("links to an Excel version that exists", () => {
    open();
    const href = screen.getAllByRole("link", { name: /Download the Excel version/ })[0].getAttribute("href");
    expect(existsSync(`public${href}`)).toBe(true);
  });
});
