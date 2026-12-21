import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoRigs } from "../data/demo-data";
import { deviceApi } from "../services/device-api";
import { useAppStore } from "./app-store";

const RIGS = "/Evil/API/Rigs";
const snapshot = (modified: string) => ({
  rig: { ...structuredClone(demoRigs[0]), id: "loaded", name: "Loaded", modified },
  rigLibrary: [{ id: "loaded", srId: "sr-l", name: "Loaded", color: "", loaded: true }, { id: "other", srId: "sr-o", name: "Other", color: "", loaded: false }],
});

let call: ReturnType<typeof vi.spyOn>; let write: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.spyOn(deviceApi, "isNative").mockReturnValue(true);
  call = vi.spyOn(deviceApi, "callMethod").mockResolvedValue({ status: 200, body: { methodReturnValue: true } });
  write = vi.spyOn(deviceApi, "setProperties").mockResolvedValue({ status: 200, body: {} });
  useAppStore.setState({ refreshFull: vi.fn().mockResolvedValue(undefined), liveSnapshot: snapshot("Saved") as never });
});
afterEach(() => vi.restoreAllMocks());

describe("rig colour from the library", () => {
  it("another rig: load it, colour it, store it, load the old one again", async () => {
    await useAppStore.getState().setRigColour("other", 4);
    const steps = [...call.mock.calls.map((args: unknown[]) => [args[1], args[2]]), ...write.mock.calls.map((args: unknown[]) => ["set", args[1]])];
    expect(steps).toEqual(expect.arrayContaining([["loadRigConfirm", ["other", "sr-o"]], ["saveRig", []], ["loadRigConfirm", ["loaded", "sr-l"]], ["set", { loadedColor: 4 }]]));
    const order = (method: string, nth = 0) => call.mock.invocationCallOrder[call.mock.calls.map((args: unknown[]) => args[1]).indexOf(method, nth)];
    expect(write.mock.invocationCallOrder[0]).toBeGreaterThan(order("loadRigConfirm"));
    expect(write.mock.invocationCallOrder[0]).toBeLessThan(order("saveRig"));
  });

  it("the loaded rig: colour and store; with unsaved changes the colour waits for SAVE, other rigs are refused", async () => {
    await useAppStore.getState().setRigColour("loaded", 5);
    expect(write).toHaveBeenCalledWith(RIGS, { loadedColor: 5 });
    expect(call).toHaveBeenCalledWith(RIGS, "saveRig", []);

    call.mockClear(); write.mockClear();
    useAppStore.setState({ liveSnapshot: snapshot("Unsaved changes") as never });
    await useAppStore.getState().setRigColour("loaded", 3);
    expect(write).toHaveBeenCalledWith(RIGS, { loadedColor: 3 });
    expect(call).not.toHaveBeenCalledWith(RIGS, "saveRig", []);

    write.mockClear();
    await useAppStore.getState().setRigColour("other", 3);
    expect(call).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });
});
