import { describe, expect, it } from "vitest";
import { chainPlacement, chainRank, logicalSlot } from "./chain-order";
import type { RigBlock } from "./types";

const block = (slot: number, name: string, category: RigBlock["category"]) => ({ slot, name, category, empty: false });
const add = (name: string, category: RigBlock["category"]) => ({ name, category });

describe("chain order", () => {
  it("ranks a pedal clone with the drives and NAM with the amps", () => {
    expect(chainRank(add("Pedal Clone", "clone"))).toBe(chainRank(add("Greener", "overdrive")));
    expect(chainRank(add("Neural Amp Modeler", "clone"))).toBe(chainRank(add("Amp", "amp")));
  });

  it("spreads blocks over an empty chain at their usual places", () => {
    expect(logicalSlot([], add("Neural Amp Modeler", "clone"))).toBe(7);
    expect(logicalSlot([], add("Greener", "overdrive"))).toBe(4);
    expect(logicalSlot([], add("AIR Reverb", "reverb"))).toBe(13);
  });

  it("puts the cab right behind its amp", () => {
    const chain = [block(7, "Neural Amp Modeler", "clone")];
    expect(logicalSlot(chain, add("IR", "ir"), 7)).toBe(8);
    expect(logicalSlot([block(1, "Neural Amp Modeler", "clone")], add("IR", "ir"), 1)).toBe(2);
  });

  it("keeps a drive in front of the amp and a delay behind it", () => {
    const chain = [block(2, "Greener", "overdrive"), block(3, "Amp", "amp"), block(4, "Cab", "cab")];
    expect(logicalSlot(chain, add("Gray Comp", "compressor"))).toBeLessThan(2);
    expect(logicalSlot(chain, add("BBD Delay", "delay"))).toBeGreaterThan(4);
    const between = logicalSlot([block(1, "Greener", "overdrive"), block(9, "Amp", "amp")], add("Black Op", "distortion"));
    expect(between).toBeGreaterThan(1);
    expect(between).toBeLessThan(9);
  });

  it("makes room by moving the blocks behind back by one, and null when the chain is full", () => {
    const chain = [block(1, "Noise Gate", "utility"), block(2, "Greener", "overdrive"), block(3, "Amp", "amp"), block(4, "IR", "ir"), block(5, "Chorus", "chorus"), block(6, "BBD Delay", "delay"), block(7, "AIR Reverb", "reverb")];
    expect(chainPlacement(chain, add("Neural Amp Modeler", "clone"))).toEqual({ slot: 4, moves: [[7, 8], [6, 7], [5, 6], [4, 5]] });
    const tail = Array.from({ length: 13 }, (_, slot) => block(slot + 1, "Chorus", "chorus"));
    expect(chainPlacement(tail, add("AIR Reverb", "reverb"))).toEqual({ slot: 13, moves: Array.from({ length: 13 }, (_, index) => [index + 1, index]) });
    const front = Array.from({ length: 13 }, (_, slot) => block(slot + 1, "Chorus", "chorus"));
    expect(chainPlacement(front, add("Greener", "overdrive"))).toEqual({ slot: 0, moves: [] });
    const end = [...Array.from({ length: 12 }, (_, slot) => block(slot, "Chorus", "chorus")), block(13, "AIR Reverb", "reverb")];
    expect(chainPlacement(end, add("BBD Delay", "delay"))).toEqual({ slot: 12, moves: [] });
    const fullBehind = [block(0, "Greener", "overdrive"), ...Array.from({ length: 12 }, (_, slot) => block(slot + 2, "AIR Reverb", "reverb"))];
    expect(chainPlacement(fullBehind, add("Black Op", "distortion"))).toEqual({ slot: 1, moves: [] });
    const packed = [...Array.from({ length: 5 }, (_, slot) => block(slot + 1, "Greener", "overdrive")), ...Array.from({ length: 8 }, (_, slot) => block(slot + 6, "AIR Reverb", "reverb"))];
    expect(chainPlacement(packed, add("Black Op", "distortion"))).toEqual({ slot: 5, moves: [[1, 0], [2, 1], [3, 2], [4, 3], [5, 4]] });
    const full = Array.from({ length: 14 }, (_, slot) => block(slot, "Chorus", "chorus"));
    expect(logicalSlot(full, add("AIR Reverb", "reverb"))).toBeNull();
  });

  it("ignores empty slots and the IN / OUT nodes", () => {
    const chain = [{ slot: 3, name: "Empty Slot", category: "utility" as const, empty: true }, block(0, "Guitar In", "input")];
    expect(logicalSlot(chain, add("Greener", "overdrive"))).toBe(4);
  });
});
