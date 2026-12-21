import { describe, expect, it } from "vitest";
import { expressionPedalCapabilities } from "./expression-pedal";

describe("expression pedal mode capabilities", () => {
  it("Classic has one lane per bank, Auto-Engage two plus off position, Advanced four; every mode has A/B", () => {
    expect(expressionPedalCapabilities(0)).toEqual({ assignmentLimit: 1, supportsAutoEngage: false, supportsBankSwitching: true });
    expect(expressionPedalCapabilities(2)).toEqual({ assignmentLimit: 2, supportsAutoEngage: true, supportsBankSwitching: true });
    expect(expressionPedalCapabilities(1)).toEqual({ assignmentLimit: 4, supportsAutoEngage: false, supportsBankSwitching: true });
  });
});
