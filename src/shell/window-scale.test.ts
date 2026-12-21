import { describe, expect, it } from "vitest";
import { BASE_SIZE, scaleFor } from "./window-scale";

describe("window scale", () => {
  it("draws the base size at 1:1 and never shrinks below it", () => {
    expect(scaleFor(BASE_SIZE.width, BASE_SIZE.height)).toBe(1);
    expect(scaleFor(1024, 700)).toBe(1);
    expect(scaleFor(0, 0)).toBe(1);
  });

  it("scales by the side that fits first", () => {
    expect(scaleFor(1920, 1200)).toBe(1.5);
    expect(scaleFor(2560, 1000)).toBe(1.25);
    expect(scaleFor(1440, 900)).toBe(1.12);
  });
});
