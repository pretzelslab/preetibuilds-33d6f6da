import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/hooks/useVisitLogger", () => ({ useVisitLogger: () => {} }));

import MelodicShowcase from "./MelodicShowcase";

describe("Melodic showcase page", () => {
  it("links to the standalone Melodic app and is not gated", () => {
    render(<MemoryRouter><MelodicShowcase /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Melodic Framework" })).toBeTruthy();
    expect(screen.getByTestId("melodic-open").getAttribute("href")).toBe("https://melodic-framework.vercel.app");
    expect(screen.queryByText(/enter.*code/i)).toBeNull();
  });
});
