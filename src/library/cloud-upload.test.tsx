import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deviceApi } from "../services/device-api";
import { CloudUploadButton, MyCloudUploadsButton } from "./cloud-upload";

vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl: vi.fn().mockResolvedValue(undefined) }));

describe("HeadRush Cloud upload", () => {
  afterEach(() => vi.restoreAllMocks());

  it("asks only for name and genre, then uploads the rig with the pedal's metadata", async () => {
    vi.spyOn(deviceApi, "cloudGenres").mockResolvedValue(["Blues", "Metal"]);
    const upload = vi.spyOn(deviceApi, "uploadRigToCloud").mockResolvedValue();
    render(<CloudUploadButton rigId="rig-7" name="Marty Lead"/>);
    fireEvent.click(screen.getByRole("button", { name: "Upload Marty Lead to HeadRush Cloud" }));
    await act(async () => {});
    expect(screen.getByLabelText("Cloud name")).toHaveValue("Marty Lead");
    const send = screen.getByRole("button", { name: "Upload" });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Genre"), { target: { value: "Metal" } });
    fireEvent.change(screen.getByLabelText("Artist"), { target: { value: "Marty" } });
    await act(async () => { fireEvent.click(send); });
    expect(upload).toHaveBeenCalledWith("rig-7", { name: "Marty Lead", genre: "Metal", artist: "Marty", track: "", description: "" });
    expect(screen.getByText("Uploaded")).toBeInTheDocument();
  });

  it("sends the rig metadata and the rig id like the pedal's own web app", async () => {
    vi.spyOn(deviceApi, "isNative").mockReturnValue(true);
    const calls: unknown[][] = [];
    vi.spyOn(deviceApi, "callMethod").mockImplementation(async (path, method, args = []) => {
      calls.push([path, method, args]);
      return { status: 200, body: { methodReturnValue: method === "getRigType" ? "RIG_TYPE_GUITAR" : true } } as never;
    });
    vi.spyOn(deviceApi, "properties").mockResolvedValue({ release_type: "RELEASE_TYPE_PUBLIC" });
    await deviceApi.uploadRigToCloud("rig-7", { name: " Marty Lead ", genre: "Metal" });
    expect(calls[0]).toEqual(["/Evil/Cloud/Master", "getRigType", ["rig-7"]]);
    const [path, method, [json, id]] = calls[1] as [string, string, [string, string]];
    expect([path, method, id]).toEqual(["/Evil/Cloud/Master", "uploadRig", "rig-7"]);
    expect(JSON.parse(json).rig_metadata).toMatchObject({ display_name: "Marty Lead", genre: "Metal", rig_type: "RIG_TYPE_GUITAR", pickup_pos: "PICKUP_POSITION_ANY", release_type: "RELEASE_TYPE_PUBLIC" });
  });

  it("signed out: Sign in asks the pedal for its login link and opens it in the browser", async () => {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    vi.spyOn(deviceApi, "isNative").mockReturnValue(true);
    let link = "";
    vi.spyOn(deviceApi, "properties").mockImplementation(async () => ({ isloggedIn: false, urlForLogin: link }));
    const call = vi.spyOn(deviceApi, "callMethod").mockImplementation(async (_path, method) => { if (method === "requestUserCodeForLogin") link = "https://account.example/login?code=AB12"; return { status: 200, body: { methodReturnValue: null } } as never; });
    render(<CloudUploadButton rigId="rig-7" name="Marty Lead"/>);
    fireEvent.click(screen.getByRole("button", { name: "Upload Marty Lead to HeadRush Cloud" }));
    await act(async () => {});
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Sign in" })); });
    expect(call).toHaveBeenCalledWith("/Evil/Cloud/Master", "requestUserCodeForLogin", []);
    expect(openUrl).toHaveBeenCalledWith("https://account.example/login?code=AB12");
    expect(screen.getByRole("button", { name: "Waiting for sign-in…" })).toBeDisabled();
  });

  it("lists the own uploads with their cloud picture and deletes one in two clicks", async () => {
    vi.spyOn(deviceApi, "listMyCloudUploads").mockResolvedValue({ item_collection: [
      { rig_metadata: { id: "r1", display_name: "Marty Lead", genre: "Metal", downloads_count: 3, image_url: "https://img.example/r1.png" } },
      { rig_metadata: { id: "r2", display_name: "Marty Clean", genre: "Blues" } },
    ] });
    const remove = vi.spyOn(deviceApi, "deleteCloudItem").mockResolvedValue();
    const { container } = render(<MyCloudUploadsButton/>);
    fireEvent.click(screen.getByRole("button", { name: "My HeadRush Cloud uploads" }));
    await act(async () => {});
    expect(screen.getByText("Marty Lead")).toBeInTheDocument();
    expect(screen.getByText("Metal · ↓ 3")).toBeInTheDocument();
    expect(document.querySelector('img[src="https://img.example/r1.png"]')).not.toBeNull();
    const del = screen.getByRole("button", { name: "Delete Marty Lead from HeadRush Cloud" });
    fireEvent.click(del);
    expect(remove).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /Delete Marty Lead from HeadRush Cloud/ })); });
    expect(remove).toHaveBeenCalledWith("r1");
    expect(screen.queryByText("Marty Lead")).toBeNull();
    expect(container).toBeTruthy();
  });

  it("asks the pedal for the own artist and lists only its items", async () => {
    vi.spyOn(deviceApi, "isNative").mockReturnValue(true);
    vi.spyOn(deviceApi, "properties").mockResolvedValue({ include_release_types: ["RELEASE_TYPE_PUBLIC"] });
    const calls: unknown[][] = [];
    vi.spyOn(deviceApi, "callMethod").mockImplementation(async (path, method, args = []) => {
      calls.push([path, method, args]);
      const route = (args as unknown[])[0];
      return { status: 200, body: { methodReturnValue: JSON.stringify(route === "artists/me" ? { artist: { id: "artist-9" } } : { item_collection: [] }) } } as never;
    });
    await deviceApi.listMyCloudUploads();
    const [, , [route, version, names, values]] = calls[1] as [string, string, [string, string, string[], string[]]];
    expect([route, version]).toEqual(["items", "v2"]);
    expect(values[names.indexOf("created_by")]).toBe("artist-9");
    await deviceApi.deleteCloudItem("r1");
    expect(calls[2]).toEqual(["/Evil/Cloud/Master", "deleteItem", ["r1"]]);
  });

  it("waits for the pedal's background upload and only then confirms the rig is listed", async () => {
    vi.spyOn(deviceApi, "isNative").mockReturnValue(true);
    const states = [true, true, false];
    vi.spyOn(deviceApi, "properties").mockImplementation(async () => ({ rigUploading: states.shift() ?? false }));
    const list = vi.spyOn(deviceApi, "listMyCloudUploads").mockResolvedValue({ item_collection: [{ rig_metadata: { display_name: "Marty Lead" } }] });
    await deviceApi.confirmCloudUpload(" Marty Lead ", 1000, 1);
    expect(states).toHaveLength(0);
    list.mockResolvedValue({ item_collection: [] });
    await expect(deviceApi.confirmCloudUpload("Marty Lead", 1000, 1)).rejects.toThrow("not in your HeadRush Cloud uploads");
    vi.mocked(deviceApi.properties).mockImplementation(async () => ({ rigUploading: true }));
    await expect(deviceApi.confirmCloudUpload("Marty Lead", 5, 1)).rejects.toThrow("still uploading");
  });
});
