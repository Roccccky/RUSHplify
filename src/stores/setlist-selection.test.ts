import { afterEach, describe, expect, it, vi } from "vitest";
import { demoDevice } from "../data/demo-data";
import { deviceApi } from "../services/device-api";
import { createHeadRushReflectionFixture } from "../test/fixtures/headrush-reflection";
import { keptSetlistId, useAppStore } from "./app-store";

afterEach(() => vi.restoreAllMocks());

describe("the chosen setlist stays chosen", () => {
  it("keeps the chosen one; the pedal's loaded one only when none is chosen or it is gone", () => {
    const lists = [{ id: "featured" }, { id: "marty" }];
    expect(keptSetlistId("marty", lists, "featured")).toBe("marty");
    expect(keptSetlistId("", lists, "featured")).toBe("featured");
    expect(keptSetlistId("deleted", lists, "featured")).toBe("featured");
    expect(keptSetlistId("deleted", lists, "")).toBe("featured");
  });

  it("a full refresh after SAVE does not jump to the setlist loaded on the pedal", async () => {
    const tree = createHeadRushReflectionFixture();
    Object.assign(tree["/Evil/API/Setlists"].value as Record<string, unknown>, { loadedID: "featured", SetlistIds: ["featured", "marty"], SetlistNames: ["Featured", "00 MARTY"], SetlistCounts: [1, 2] });
    vi.spyOn(deviceApi, "isNative").mockReturnValue(true);
    vi.spyOn(deviceApi, "subtree").mockResolvedValue(tree as never);
    vi.spyOn(deviceApi, "getSetlist").mockResolvedValue({ rigs: [], rig_names: [] });
    useAppStore.setState({ device: { ...demoDevice, status: "ready" }, pendingWrites: [], selectedSetlistId: "marty",
      setlists: [{ id: "featured", name: "Featured", items: [] }, { id: "marty", name: "00 MARTY", items: [] }] });
    await useAppStore.getState().refreshFull("manual");
    expect(useAppStore.getState().selectedSetlistId).toBe("marty");
  });
});
