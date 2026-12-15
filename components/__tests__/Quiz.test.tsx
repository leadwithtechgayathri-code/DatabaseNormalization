// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Quiz } from "../lesson/Quiz";
import { useProgress } from "@/store/progress";

afterEach(cleanup);

const questions = [
  {
    id: "q1",
    prompt: "Key of the 1NF orders sheet?",
    options: [
      { text: "{OrderID}", correct: false, explanation: "OrderID repeats per product." },
      { text: "{OrderID, ProductID}", correct: true, explanation: "Unique per row." },
    ],
  },
  {
    id: "q2",
    multi: true,
    prompt: "Which are anomalies?",
    options: [
      { text: "Insertion", correct: true, explanation: "Blocked insert." },
      { text: "Update", correct: true, explanation: "Copies disagree." },
      { text: "Compile", correct: false, explanation: "Not an anomaly." },
    ],
  },
];

describe("Quiz", () => {
  it("shows an explanation for every option after answering and saves the score", () => {
    render(<Quiz id="test-quiz" questions={questions} />);
    fireEvent.click(screen.getByLabelText("{OrderID}"));
    fireEvent.click(screen.getAllByRole("button", { name: "Check answer" })[0]);
    expect(screen.getByText("OrderID repeats per product.")).toBeTruthy();
    expect(screen.getByText("Unique per row.")).toBeTruthy();
    expect(screen.getByText(/Not quite — read/)).toBeTruthy();

    fireEvent.click(screen.getByLabelText("Insertion"));
    fireEvent.click(screen.getByLabelText("Update"));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    expect(screen.getByText("Right!")).toBeTruthy();
    expect(screen.getByText("You got 1 of 2.")).toBeTruthy();
    expect(useProgress.getState().quizScores["test-quiz"]).toBe(0.5);
  });

  it("allows retrying a question", () => {
    render(<Quiz id="retry" questions={questions} />);
    fireEvent.click(screen.getByLabelText("{OrderID}"));
    fireEvent.click(screen.getAllByRole("button", { name: "Check answer" })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
    fireEvent.click(screen.getByLabelText("{OrderID, ProductID}"));
    fireEvent.click(screen.getAllByRole("button", { name: "Check answer" })[0]);
    expect(screen.getByText("Right!")).toBeTruthy();
  });
});
