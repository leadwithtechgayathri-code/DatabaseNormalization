// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StepPlayer } from "../viz/StepPlayer";
import { closure } from "@/engine/closure";
import { orders1NF } from "@/datasets/store/orders";

afterEach(cleanup);

const steps = closure(["OrderID"], orders1NF.fds).steps;

function setup() {
  render(
    <StepPlayer
      label="Closure of {OrderID}"
      steps={steps}
      render={(s) => <p>visual: {s.title}</p>}
    />,
  );
  return screen.getByRole("group");
}

describe("StepPlayer", () => {
  it("shows the first step's title, reason and counter", () => {
    setup();
    expect(screen.getByText(`Step 1 of ${steps.length}`)).toBeTruthy();
    expect(screen.getAllByText(steps[0].title).length).toBeGreaterThan(0);
    expect(screen.getByText(steps[0].reason)).toBeTruthy();
  });

  it("moves with buttons and keyboard, and restarts with R", () => {
    const group = setup();
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(screen.getByText(`Step 2 of ${steps.length}`)).toBeTruthy();
    fireEvent.keyDown(group, { key: "ArrowRight" });
    expect(screen.getByText(`Step 3 of ${steps.length}`)).toBeTruthy();
    fireEvent.keyDown(group, { key: "ArrowLeft" });
    expect(screen.getByText(`Step 2 of ${steps.length}`)).toBeTruthy();
    fireEvent.keyDown(group, { key: "r" });
    expect(screen.getByText(`Step 1 of ${steps.length}`)).toBeTruthy();
  });

  it("disables Back on the first step and Next on the last", () => {
    const group = setup();
    expect(
      (screen.getByRole("button", { name: "Back to previous step" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    for (let i = 0; i < steps.length + 2; i++) fireEvent.keyDown(group, { key: "ArrowRight" });
    expect((screen.getByRole("button", { name: "Next step" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("announces the caption politely", () => {
    setup();
    const live = document.querySelector('[aria-live="polite"]')!;
    expect(live.textContent).toContain(steps[0].reason);
  });
});
