import { describe, expect, it } from "vitest";
import { appendRigToHeadRushSetlist, appendRigsToHeadRushSetlist } from "./app-store";

describe("adding a saved rig to a setlist", () => {
  it("takes the document as FW 5.2.0 returns it: no name, a deleted rig with an empty name", () => {
    const fromPedal = { author: "", id: "marty", readonly: false, version: "1.0.0", rigs: ["r1", "gone", "r2"], rig_names: ["Clean", "", "Drive"] };
    expect(appendRigToHeadRushSetlist(fromPedal, "marty", "00 MARTY", "new", "TEST Pedaltest")).toEqual({
      id: "marty", name: "00 MARTY", data: [{ id: "r1", order: 0 }, { id: "gone", order: 1 }, { id: "r2", order: 2 }, { id: "new", order: 3 }],
    });
  });

  it("appends several rigs in one document, flat and song view; read-only setlists refuse", () => {
    const flat = { author: "", id: "a", readonly: false, version: "1.0.0", rigs: ["r1"], rig_names: ["Clean"] };
    expect(appendRigsToHeadRushSetlist(flat, "a", "A", [{ rigId: "r2", rigName: "Drive" }, { rigId: "r3", rigName: "Lead" }]).data).toEqual([{ id: "r1", order: 0 }, { id: "r2", order: 1 }, { id: "r3", order: 2 }]);
    const songs = { author: "", id: "b", readonly: false, version: "1.0.0", songs: [{ song_id: "s1", song_name: "One", rigs: ["r1"], rig_names: ["Clean"] }] };
    const data = appendRigsToHeadRushSetlist(songs, "b", "B", [{ rigId: "r2", rigName: "Drive", songId: "s2" }, { rigId: "r3", rigName: "Lead", songId: "s3" }]).data;
    expect(data.map((row) => [row.song_id, row.rig_id])).toEqual([["s1", "r1"], ["s2", "r2"], ["s3", "r3"]]);
    expect(() => appendRigsToHeadRushSetlist({ ...flat, readonly: true }, "a", "A", [{ rigId: "r2", rigName: "Drive" }])).toThrow(/read-only.*rig was not added/);
  });
});
