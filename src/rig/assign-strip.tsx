import { useAppStore } from "../stores/app-store";
import { colorForIndex } from "../domain/headrush-reflection";
import { expressionPedalCapabilities } from "../domain/expression-pedal";
import { cn } from "../lib/utils";
import { FOOTSWITCH, numeric } from "./inspector";
import { Footswitch, inkFor } from "../components/rp/controls";
import { switchPress } from "./switch-press";


/** Bottom of RIG: the rig's hardware assignments. All six footswitches (banks A and B
 * side by side, whatever the pedal) and the expression pedal (plus the external one when it is in use).
 * A click presses a switch at once where the app can (see `switchPress`): a block switch toggles its block, a
 * scene switch recalls its scene (A–F = switch 1–6). The card follows it while it shows a footswitch. A switch
 * the app cannot press opens in the card; a right click opens any switch there. */
export function AssignStrip({ selectedSwitch, onSwitch, onPedal }: { selectedSwitch: number | null; onSwitch: (number: number) => void; onPedal: () => void }) {
  const tree = useAppStore((store) => store.liveSubtree) ?? {};
  const fs = tree[FOOTSWITCH]?.value ?? {};
  const rig = useAppStore((store) => store.liveSnapshot?.rig ?? store.rigs.find((item) => item.id === store.selectedRigId) ?? store.rigs[0]);
  return <section className="rp-zone rp-assign" aria-label="Hardware assignments">
    {(["A", "B"] as const).map((bank) => <div key={bank} className="rp-assign__group" role="group" aria-label={`Footswitch bank ${bank}`}>
      <b className="rp-assign__bank" aria-hidden="true">BANK {bank}</b>
      <div className="rp-assign__switches">{(bank === "A" ? [1, 2, 3] : [4, 5, 6]).map((number, index) => {
        const mode = numeric(fs[`ModeNew${number}`]); const module = String(fs[`Module${number}`] ?? "Unassigned"); const operation = String(fs[`Operation${number}`] ?? "");
        const { on, press } = switchPress(fs, number, rig?.blocks ?? []); const label = String(fs[`FootSwitchText${number}`] ?? `FS ${index + 1}`);
        const detail = mode === 2 ? "Scene" : module === "Unassigned" ? "" : operation ? `${module} · ${operation}` : module;
        const states = numeric(fs[`SceneNumberOfStates${number}`], 1) === 2 ? 2 : 1;
        const sceneLive = mode === 2 && on;
        const empty = mode !== 2 && module === "Unassigned";
        return <div key={number} className="rp-assign__fs" data-empty={empty || undefined} data-ink={empty ? undefined : inkFor(colorForIndex(numeric(fs[`FootSwitchColour${number}`])))} style={empty ? undefined : { "--knob-colour": colorForIndex(numeric(fs[`FootSwitchColour${number}`])) } as React.CSSProperties} title={detail || undefined} data-own-context-menu onContextMenu={(event) => { event.preventDefault(); onSwitch(number); }}>
          <Footswitch label={`Footswitch ${index + 1}, bank ${bank}`} caption={empty ? "EMPTY" : label} on={on} colour={empty ? undefined : colorForIndex(numeric(fs[`FootSwitchColour${number}`]))} onClick={() => { if (!press) { onSwitch(number); return; } void press().catch(() => undefined); if (selectedSwitch !== null) onSwitch(number); }}/>
          <span className="rp-assign__sub">{mode === 2 ? <>SCENE{states === 2 && <Lights labels={["1", "2"]} lit={sceneLive && numeric(fs.LastSceneState) === 1 ? 1 : 0} live={sceneLive}/>}</> : empty ? "—" : module}</span>
        </div>;
      })}</div>
    </div>)}
    {(() => {
      // One pedal, banks A (Pedal1) and B (Pedal2): the bank that plays now and its targets.
      const first = tree["/Evil/Engine/Pedal1"]?.value ?? {};
      const hasB = Boolean(tree["/Evil/Engine/Pedal2"]);
      const live = hasB && first.PedalAssignment === true ? 1 : 0;
      const values = tree[`/Evil/Engine/Pedal${live + 1}`]?.value ?? {};
      const { assignmentLimit } = expressionPedalCapabilities(Math.max(0, Math.min(2, numeric(first.PedalMode))) as 0 | 1 | 2);
      const targets = Array.from({ length: assignmentLimit }, (_, index) => index + 1)
        .map((lane) => String(values[`Module${lane}`] ?? "").trim())
        .filter((name) => name && name.toLowerCase() !== "unassigned");
      // Drawn like a stomp: stripe on top (lit when it moves something), the treadle, caption and target below.
      // AssignmentColourN is the HeadRush colour + 1 (0 = none); the first lane's colour paints the pedal.
      const tint = numeric(values.AssignmentColour1, 0) > 0 ? colorForIndex(numeric(values.AssignmentColour1) - 1) : undefined;
      return <div className="rp-assign__pedals"><b className="rp-assign__bank" aria-hidden="true">EXPRESSION</b><button type="button" className={cn("rp-exp-pedal", targets.length > 0 && "on")} data-ink={tint ? inkFor(tint) : undefined} style={tint ? { "--knob-colour": tint } as React.CSSProperties : undefined} onClick={onPedal} aria-label="Expression pedal" title={targets.join(" · ") || undefined}>
        <span className="rp-exp-pedal__stripe" aria-hidden="true"/>
        <span className="rp-exp-pedal__shape" aria-hidden="true"><i/><i/><i/></span>
        <span className="rp-exp-pedal__caption">{targets.length ? `${targets[0]}${targets.length > 1 ? ` +${targets.length - 1}` : ""}` : "EXP"}</span>
        <span className="rp-assign__sub">EXP{hasB && <Lights labels={["A", "B"]} lit={live} live/>}</span>
      </button></div>;
    })()}
  </section>;
}

/** Two small lights side by side (scene state 1/2, expression bank A/B): the one in use is lit. */
function Lights({ labels, lit, live }: { labels: [string, string]; lit: number; live: boolean }) {
  return <span className="rp-lights" data-live={live || undefined}>{labels.map((text, index) => <b key={text} data-on={index === lit || undefined}>{text}</b>)}</span>;
}
