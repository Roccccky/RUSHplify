import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NodeInspector } from "./inspector";
import { deviceApi } from "../services/device-api";
import { useAppStore } from "../stores/app-store";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const input = { value: { PresetName: "Tight Gate", InputGain: 0.83, GateThresh: 0, GateRelease: 0.3, FilterThreshold: 0, labels: ["Input Gain", "Gate Thresh", "Gate Rel", "Noise Filter"], order: ["InputGain", "GateThresh", "GateRelease", "FilterThreshold"] } } as never;

describe("IN / OUT / MIX presets", () => {
  it("lists the Input presets, loads one, saves, renames and deletes (two clicks)", async () => {
    useAppStore.setState({ refreshPage: vi.fn().mockResolvedValue(undefined) } as never);
    vi.spyOn(deviceApi, "blockPresets").mockResolvedValue(["+Default", "No Gate", "Tight Gate"]);
    const load = vi.spyOn(deviceApi, "loadBlockPreset").mockResolvedValue();
    const create = vi.spyOn(deviceApi, "createBlockPreset").mockResolvedValue();
    const rename = vi.spyOn(deviceApi, "renameBlockPreset").mockResolvedValue();
    const remove = vi.spyOn(deviceApi, "deleteBlockPreset").mockResolvedValue();
    render(<NodeInspector node="input" object={input}/>);
    await act(async () => {});
    expect(screen.getByText("Tight Gate")).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Next Preset" })));
    expect(load).toHaveBeenCalledWith("Input", "+Default");

    fireEvent.click(screen.getByRole("button", { name: "Save Input preset" }));
    const field = screen.getByRole("textbox", { name: "New preset name" });
    fireEvent.change(field, { target: { value: "Marty Gate" } });
    await act(async () => fireEvent.keyDown(field, { key: "Enter" }));
    expect(create).toHaveBeenCalledWith("Input", "Marty Gate");

    fireEvent.click(screen.getByRole("button", { name: "Rename Input preset" }));
    const renaming = screen.getByRole("textbox", { name: "Preset name" });
    fireEvent.change(renaming, { target: { value: "Tighter Gate" } });
    await act(async () => fireEvent.keyDown(renaming, { key: "Enter" }));
    expect(rename).toHaveBeenCalledWith("Input", "Tight Gate", "Tighter Gate");

    fireEvent.click(screen.getByRole("button", { name: "Delete Input preset" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirm: Delete Input preset" })));
    expect(remove).toHaveBeenCalledWith("Input", "Tight Gate");
  });
});
