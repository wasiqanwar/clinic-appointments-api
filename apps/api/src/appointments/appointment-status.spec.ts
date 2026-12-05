import { canTransition, isTerminal } from "./appointment-status";

describe("appointment status transitions", () => {
  it("allows the documented happy path", () => {
    expect(canTransition("scheduled", "checked_in")).toBe(true);
    expect(canTransition("checked_in", "in_progress")).toBe(true);
    expect(canTransition("in_progress", "completed")).toBe(true);
  });

  it("allows cancel and no-show from early states", () => {
    expect(canTransition("scheduled", "cancelled")).toBe(true);
    expect(canTransition("scheduled", "no_show")).toBe(true);
    expect(canTransition("checked_in", "cancelled")).toBe(true);
    expect(canTransition("in_progress", "no_show")).toBe(true);
  });

  it("rejects illegal transitions", () => {
    expect(canTransition("completed", "scheduled")).toBe(false);
    expect(canTransition("cancelled", "checked_in")).toBe(false);
    expect(canTransition("scheduled", "completed")).toBe(false);
    expect(canTransition("in_progress", "cancelled")).toBe(false);
  });

  it("marks terminal states", () => {
    expect(isTerminal("completed")).toBe(true);
    expect(isTerminal("cancelled")).toBe(true);
    expect(isTerminal("no_show")).toBe(true);
    expect(isTerminal("scheduled")).toBe(false);
  });
});
