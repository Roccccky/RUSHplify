import { describe, expect, it } from "vitest";
import { pedalMarks } from "./chain-page";

const tree = (a: Record<string, unknown>, b: Record<string, unknown>) => ({ "/Evil/Engine/Pedal1": { value: a }, "/Evil/Engine/Pedal2": { value: b } });

describe("pedalMarks", () => {
  it("marks the wah on B and the volume on A, lit by the toe switch", () => {
    const a = { SlotIsControlled12: true, PedalAssignment: false }; const b = { SlotIsControlled2: true };
    expect(pedalMarks(tree(a, b))).toEqual({ 11: { bank: "A", live: true }, 1: { bank: "B", live: false } });
    expect(pedalMarks(tree({ ...a, PedalAssignment: true }, b))).toEqual({ 11: { bank: "A", live: false }, 1: { bank: "B", live: true } });
  });
  it("shows the bank playing for a slot on both banks and ignores B with an external pedal", () => {
    expect(pedalMarks(tree({ SlotIsControlled3: true, PedalAssignment: true }, { SlotIsControlled3: true }))).toEqual({ 2: { bank: "B", live: true } });
    expect(pedalMarks(tree({ ExternalPedalMode: true, PedalAssignment: true }, { SlotIsControlled3: true }))).toEqual({});
  });
});
