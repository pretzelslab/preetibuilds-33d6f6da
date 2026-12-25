import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TaskHandover from "./TaskHandover";
import { GOVERNANCE_TILES } from "@/data/homeConfig";
import { ANSWER_ORDER, CHECKS, EXAMPLE, STEPS, STORAGE_KEY, assess, confidenceFor, parseSaved, resultFor, summaryText, type Answer, type Answers } from "@/lib/taskHandover";

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn(); // jsdom has no scrolling
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const all = (answer: Answer, change: Answers = {}): Answers => ({ ...Object.fromEntries(STEPS.map((s) => [s.question.id, answer])), ...change });
const open = () => render(<MemoryRouter><TaskHandover /></MemoryRouter>);
const press = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const seed = (answers: Answers, task = "Refunds") => localStorage.setItem(STORAGE_KEY, JSON.stringify({ task, answers }));
const saved = () => parseSaved(localStorage.getItem(STORAGE_KEY));

describe("handover rules", () => {
  it("has five checks, ten unique questions and four distinct answers each", () => {
    expect(CHECKS.map((c) => c.name)).toEqual(["Describe", "Judge", "Contain", "Watch", "Resume"]);
    expect(new Set(STEPS.map((s) => s.question.id)).size).toBe(10);
    STEPS.forEach((s) => expect(new Set(ANSWER_ORDER.map((a) => s.question.options[a])).size).toBe(4));
  });

  it("result and confidence change at the right edges", () => {
    expect([0, 1, 2, 3, 4].map(resultFor)).toEqual(["Keep with people", "Keep with people", "Trial with review", "Trial with review", "Hand over"]);
    expect([0, 1, 2, 3, 10].map(confidenceFor)).toEqual(["High", "Medium", "Medium", "Low", "Low"]);
  });

  it("any single weak check caps the result", () => {
    expect(assess(all("proven"))).toMatchObject({ result: "Hand over", weakest: [], gaps: [] });
    CHECKS.forEach((c) => {
      const a = assess(all("proven", { [c.questions[0].id]: "no", [c.questions[1].id]: "no" }))!;
      expect(a.result).toBe("Keep with people");
      expect(a.weakest).toEqual([c]);
    });
  });

  it("not knowing scores zero and lowers confidence", () => {
    expect(assess(all("proven", { undo: "unknown" }))).toMatchObject({ result: "Trial with review", confidence: "Medium", unknowns: 1 });
    expect(assess(all("unknown"))).toMatchObject({ result: "Keep with people", confidence: "Low" });
  });

  it("gives no result until every question is answered", () => {
    const { recent: _recent, ...nine } = all("proven");
    expect(assess(nine)).toBeNull();
  });

  it("lists gaps weakest first, in the summary too", () => {
    const a = assess(all("proven", { steps: "partly", byhand: "no", recent: "no" }))!;
    expect(a.gaps.map((g) => g.check.id)).toEqual(["resume", "describe"]);
    expect(summaryText("Refunds", a)).toMatch(/Refunds\nResult: Keep with people[\s\S]*1\. Resume[\s\S]*2\. Describe/);
  });

  it("damaged saved data never breaks the page", () => {
    [null, "not json", "5", "null", '{"answers":null}', '{"answers":"x","task":{}}'].forEach((raw) => expect(parseSaved(raw)).toEqual({ task: "", answers: {} }));
    expect(parseSaved('{"task":"A","answers":{"steps":"no","undo":9,"other":"no"}}')).toEqual({ task: "A", answers: { steps: "no" } });
  });
});

describe("Task Handover page", () => {
  it("has a home page tile pointing to it", () => {
    expect(GOVERNANCE_TILES.filter((t) => t.link === "/task-handover").map((t) => t.title)).toEqual(["Human-AI Task Handover Check"]);
  });

  it("runs start to finish, one question at a time", () => {
    open();
    fireEvent.change(screen.getByLabelText(/Which task/), { target: { value: "Refund replies" } });
    press(/Start the check/);
    STEPS.forEach((s, i) => {
      expect(screen.getByText(`Question ${i + 1} of 10`)).toBeTruthy();
      expect(document.activeElement?.textContent).toBe(s.question.ask);
      expect(screen.getAllByRole("radio")).toHaveLength(4);
      const next = screen.getByRole("button", { name: /Next|See the result/ }) as HTMLButtonElement;
      expect(next.disabled).toBe(true);
      fireEvent.click(screen.getByRole("radio", { name: s.question.options.proven }));
      fireEvent.click(next);
    });
    expect(screen.getByRole("heading", { name: "Hand over" })).toBe(document.activeElement);
    expect(screen.getByText("Refund replies")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Capability Debt/ })).toBeNull();
  });

  it("a weak Resume links to the register; other gaps don't", () => {
    seed(all("proven", { recent: "no" }));
    open();
    press(/See your result/);
    expect(screen.getByRole("link", { name: /Capability Debt/ }).getAttribute("href")).toBe("/capability-debt");
    cleanup();
    seed(all("proven", { steps: "no" }));
    open();
    press(/See your result/);
    expect(screen.queryByRole("link", { name: /Capability Debt/ })).toBeNull();
  });

  it("the graph shows every score and marks only the weakest checks", () => {
    seed(all("proven", { steps: "partly", byhand: "no", recent: "no" }));
    const { container } = open();
    press(/See your result/);
    expect(screen.getByRole("img", { name: /Describe 3, Judge 4, Contain 4, Watch 4, Resume 0/ })).toBeTruthy();
    expect(container.querySelectorAll("circle[data-weakest]")).toHaveLength(5);
    expect(container.querySelectorAll('circle[data-weakest="true"]')).toHaveLength(1);
  });

  it("shows a labelled example with a graph that is never saved and goes away once you start", () => {
    open();
    const example = screen.getByRole("region", { name: "Example result" });
    expect(example.textContent).toContain(`Example: ${EXAMPLE.task}`);
    expect(assess(EXAMPLE.answers)).toMatchObject({ result: "Trial with review", confidence: "Medium" });
    expect(screen.getByRole("heading", { name: "Trial with review", level: 3 })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Describe 3, Judge 4, Contain 3, Watch 3, Resume 2/ })).toBeTruthy();
    expect(saved()).toEqual({ task: "", answers: {} });
    press(/Start the check/);
    expect(screen.queryByRole("region", { name: "Example result" })).toBeNull();
  });

  it("picks up where you left off, and Back keeps the answer", () => {
    seed({ steps: "partly", exceptions: "no" });
    open();
    press(/Continue \(2 of 10/);
    expect(screen.getByText("Question 3 of 10")).toBeTruthy();
    press(/Back/);
    expect((screen.getByRole("radio", { name: "No" }) as HTMLInputElement).checked).toBe(true);
  });

  it("changing an answer updates the result, and starting over clears it", () => {
    seed(all("proven", { steps: "no" }));
    open();
    press(/See your result/);
    expect(screen.getByRole("heading", { name: "Trial with review" })).toBeTruthy();
    press(/Change answers/);
    fireEvent.click(screen.getByRole("radio", { name: STEPS[0].question.options.proven }));
    STEPS.forEach(() => press(/Next|See the result/));
    expect(screen.getByRole("heading", { name: "Hand over" })).toBeTruthy();
    press(/Check another task/);
    expect(saved()).toEqual({ task: "", answers: {} });
    expect(screen.getByRole("button", { name: /Start the check/ })).toBeTruthy();
  });

  it("still works when the browser blocks storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    open();
    press(/Start the check/);
    expect(screen.getByText("Question 1 of 10")).toBeTruthy();
  });
});
