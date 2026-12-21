import { ArrowDownAZ, Copy, GripVertical, Palette, Pencil, Play, Plus, Save, Search, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAppStore } from "../stores/app-store";
import { IconButton, Input } from "../components/ui";
import { useLibraryDrag, type LibraryDragPayload, type LibraryDropTarget } from "./use-library-drag";
import { cn } from "../lib/utils";
import { EditableName, NameField } from "../components/rp/name-field";
import { ConfirmButton } from "../components/rp/confirm-button";
import { useRigNameSuggestion } from "../rig/use-rig-name-suggestion";
import { Segment } from "../components/rp/controls";
import { RIG_SORTS, TONE_FAMILIES, sortRigs, toneFamily, type RigSort, type ToneFamily } from "./rig-sort";
import { RIG_COLOURS, RigColourPicker } from "../shell/rush-shell";
import { colorForIndex } from "../domain/headrush-reflection";
import { CloudUploadButton, MyCloudUploadsButton } from "./cloud-upload";
import "../styles/rp-library.css";
export { BackupPage } from "./backup-page";
export { FilesPage } from "./files-page";

const SORT_KEY = "rushplify-rig-sort";
const savedSort = (): RigSort => { try { const value = localStorage.getItem(SORT_KEY); if (RIG_SORTS.some((sort) => sort.value === value)) return value as RigSort; } catch { /* convenience only */ } return "pedal"; };

/** Sort (pedal order, A–Z, colour from clean to heavy, tempo) and filter by tone family, shared by both rig lists. */
function useRigSort<T extends { name: string; color: string; tempo?: number }>(rigs: T[], query: string) {
  const [sort, setSortState] = useState<RigSort>(savedSort);
  const [families, setFamilies] = useState<ToneFamily[]>([]);
  const setSort = (next: RigSort) => { setSortState(next); try { localStorage.setItem(SORT_KEY, next); } catch { /* convenience only */ } };
  const toggle = (family: ToneFamily) => setFamilies((current) => current.includes(family) ? current.filter((item) => item !== family) : [...current, family]);
  const present = new Set(rigs.map((rig) => toneFamily(rig.color)));
  const rows = sortRigs(rigs.filter((rig) => rig.name.toLowerCase().includes(query.toLowerCase()) && (!families.length || families.includes(toneFamily(rig.color)))), sort);
  const bar = <div className="rp-lib__sort">
    <Segment label="Sort rigs" value={sort} options={RIG_SORTS} onChange={(next) => setSort(next as RigSort)}/>
    <div className="rp-lib__families" role="group" aria-label="Filter by colour">{TONE_FAMILIES.filter((family) => present.has(family.id)).map((family) => <button key={family.id} type="button" title={family.label} aria-label={family.label} aria-pressed={families.includes(family.id)} style={{ "--family": family.colour } as React.CSSProperties} onClick={() => toggle(family.id)}/>)}</div>
  </div>;
  return { rows, bar };
}

/** The colour square of a rig; a click opens the nine HeadRush colours. */
function RigColourButton({ rigId, colour, name }: { rigId: string; colour: string; name: string }) {
  const setRigColour = useAppStore((state) => state.setRigColour);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!at) return;
    const close = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setAt(null); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") setAt(null); };
    window.addEventListener("pointerdown", close, true); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", close, true); window.removeEventListener("keydown", key); };
  }, [at]);
  const value = RIG_COLOURS.find((item) => colorForIndex(item.value) === colour)?.value ?? 0;
  return <span className="rp-lib__colour" ref={box}>
    <button type="button" aria-label={`Colour of ${name}`} aria-expanded={Boolean(at)} style={{ background: colour }}
      onClick={(event) => { event.stopPropagation(); const rect = event.currentTarget.getBoundingClientRect(); setAt((open) => open ? null : { left: rect.left - 6, top: rect.bottom + 6 }); }}/>
    {at && <div className="rp-lib__colours" style={at} onClick={(event) => event.stopPropagation()}><RigColourPicker value={value} onChange={(next) => { setAt(null); if (next !== value) void setRigColour(rigId, next); }}/></div>}
  </span>;
}

/** Load a rig to hear it: on the pedal when connected, otherwise just select it. */
function useRigLoader() {
  const store = useAppStore();
  const live = store.liveSnapshot;
  const currentId = live?.rig.id ?? store.selectedRigId;
  const load = (rigId: string) => { const summary = live?.rigLibrary.find((rig) => rig.id === rigId); if (live) void store.loadRig(rigId, summary?.srId); else store.selectRig(rigId); };
  return { currentId, load };
}

function reorder(items: Array<{ id: string }>, target: Array<{ id: string }>, move: (from: number, to: number) => void) {
  const current = items.map((item) => item.id);
  target.forEach((item, to) => { const from = current.indexOf(item.id); if (from === to) return; move(from, to); current.splice(to, 0, ...current.splice(from, 1)); });
}

/** LIBRARY · SETLISTS in three columns: setlists | the selected setlist (ordered) | all rigs. */
export function SetlistsPage() {
  const store = useAppStore();
  const list = store.setlists.find((item) => item.id === store.selectedSetlistId) ?? null;
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [naming, setNaming] = useState<"new" | "rename" | null>(null);
  const key = (items: Array<{ rigId: string; title: string }>) => items.map((item) => item.rigId || item.title).join("|");
  useEffect(() => { if (!store.selectedSetlistId && store.setlists[0]) store.selectSetlist(store.setlists[0].id); }, [store.setlists.length]);
  useEffect(() => { if (list && saved[list.id] === undefined) setSaved((map) => ({ ...map, [list.id]: key(list.items) })); }, [list?.id, list?.items.length]);
  const dirty = Boolean(list && saved[list.id] !== undefined && saved[list.id] !== key(list.items));
  const { rows: rigs, bar: sortBar } = useRigSort(store.rigs, query);
  const rigOf = (rigId: string, title: string) => store.rigs.find((rig) => rig.id === rigId) ?? store.rigs.find((rig) => rig.name === title);
  const colourOf = (rigId: string, title: string) => rigOf(rigId, title)?.color ?? "var(--rp-off)";
  const { currentId, load } = useRigLoader();
  const [rigNaming, setRigNaming] = useState<{ rigId: string; kind: "rename" | "copy" } | null>(null);
  const [rowNaming, setRowNaming] = useState<string | null>(null);
  const rigNames = store.rigs.map((rig) => rig.name);
  const suggest = useRigNameSuggestion(store.rigs.find((rig) => rig.id === currentId)?.name ?? "");
  const suggestCopy = useRigNameSuggestion();

  const save = async () => { if (!list) return; await store.saveSelectedSetlist(); setSaved((map) => ({ ...map, [list.id]: key(useAppStore.getState().setlists.find((item) => item.id === list.id)?.items ?? []) })); };
  const setlistNames = store.setlists.map((item) => item.name);
  const create = (name: string) => store.createSetlist(name);
  const rename = (name: string) => list ? store.renameSetlist(list.id, name) : undefined;
  const remove = () => { if (list) void store.deleteSetlist(list.id); };

  // Drag and drop: rows (one or the picked ones) reorder the setlist or go onto another setlist
  // (move; ⌥ keeps them here too). Rigs from the right column go into the setlist or onto another one.
  const [picked, setPicked] = useState<string[]>([]);
  const anchor = useRef<number | null>(null);
  useEffect(() => { setPicked([]); anchor.current = null; }, [list?.id]);
  const pick = (itemId: string, index: number, event: React.MouseEvent) => {
    if (!list) return;
    if (event.shiftKey && anchor.current !== null) { const [from, to] = [anchor.current, index].sort((a, b) => a - b); setPicked(list.items.slice(from, to + 1).map((item) => item.id)); return; }
    anchor.current = index;
    if (event.metaKey || event.ctrlKey) { setPicked((current) => current.includes(itemId) ? current.filter((idOf) => idOf !== itemId) : [...current, itemId]); return; }
    setPicked((current) => current.length === 1 && current[0] === itemId ? [] : [itemId]);
  };
  useEffect(() => {
    if (!picked.length) return;
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest("input, textarea, [contenteditable]")) return;
      if (event.key === "Escape") setPicked([]);
      if (event.key === "Backspace" || event.key === "Delete") { event.preventDefault(); picked.forEach((itemId) => store.removeSetlistItem(itemId)); setPicked([]); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [picked]);
  const rowsPayload = (itemId: string): LibraryDragPayload => {
    const items = list?.items ?? [];
    const rows = picked.includes(itemId) ? items.filter((item) => picked.includes(item.id)) : items.filter((item) => item.id === itemId);
    if (!picked.includes(itemId)) setPicked([itemId]);
    return { kind: "rows", itemIds: rows.map((item) => item.id), rigIds: rows.map((item) => item.rigId), label: rows.length === 1 ? rows[0].title : `${rows.length} RIGS`, colour: rows.length === 1 ? colourOf(rows[0].rigId, rows[0].title) : "var(--rp-dim)" };
  };
  const canDrop = (payload: LibraryDragPayload, target: LibraryDropTarget) => Boolean(list) && (target.kind === "slot" || target.id !== list?.id || payload.kind === "rig");
  const drop = (payload: LibraryDragPayload, target: LibraryDropTarget, copy: boolean) => {
    if (!list) return;
    if (target.kind === "slot") { if (payload.kind === "rows") store.placeSetlistItems(payload.itemIds, target.index); else store.insertRigsInSetlist(payload.rigIds, target.index); return; }
    if (target.id === list.id) { payload.rigIds.forEach((rigId) => store.addRigToSetlist(rigId)); return; }
    const moving = payload.kind === "rows" && !copy ? payload.itemIds : [];
    void store.sendRigsToSetlist(target.id, payload.rigIds, moving).then(() => {
      const after = useAppStore.getState().setlists.find((item) => item.id === list.id);
      if (moving.length && after && !after.items.some((item) => moving.includes(item.id))) { setSaved((map) => ({ ...map, [list.id]: key(after.items) })); setPicked([]); }
    });
  };
  const drag = useLibraryDrag(drop, canDrop);
  const dragged = drag.payload?.kind === "rows" ? drag.payload.itemIds : [];
  const slot = drag.target?.kind === "slot" ? drag.target.index : null;
  const sortList = (sort: RigSort) => { if (!list) return; const keyed = list.items.map((item) => ({ ...item, name: item.title, color: colourOf(item.rigId, item.title) })); reorder(list.items, sortRigs(keyed, sort), store.moveSetlistItem); };

  return <div className="rp-lib rp-lib--three">
    <aside className="rp-lib__col" aria-label="Setlists">
      <header className="rp-lib__head"><span>SETLISTS</span><IconButton label="New setlist" onClick={() => setNaming("new")}><Plus size={15}/></IconButton></header>
      {naming === "new" && <div className="rp-lib__naming"><NameField label="New setlist name" placeholder="Setlist" taken={setlistNames} value="" onSubmit={async (name) => { await create(name); setNaming(null); }} onCancel={() => setNaming(null)}/></div>}
      <ol className="rp-lib__list">{store.setlists.map((item) => <li key={item.id}><button data-lib-setlist={item.id} className={cn(item.id === list?.id && "on", drag.target?.kind === "setlist" && drag.target.id === item.id && "drop-into")} aria-current={item.id === list?.id || undefined} onClick={() => store.selectSetlist(item.id)}><span>{item.name}</span>{item.id === store.liveSnapshot?.loadedSetlistId && <i className="rp-dot on rp-lib__livedot" aria-label="On pedal"/>}<small>{item.items.length}</small></button></li>)}</ol>
    </aside>
    <section className="rp-lib__col rp-lib__main" aria-label="Setlist">
      {list ? <>
        <header className="rp-lib__head rp-lib__head--main">
          <strong className="rp-lib__title"><EditableName label="Setlist name" value={list.name} taken={setlistNames} editing={naming === "rename"} onEditingChange={(on) => setNaming(on ? "rename" : null)} onRename={rename}/></strong>
          <IconButton label="Rename setlist" onClick={() => setNaming("rename")}><Pencil size={14}/></IconButton>
          <ConfirmButton label="Delete setlist" onConfirm={remove}><Trash2 size={14}/></ConfirmButton>
          {list.id === store.liveSnapshot?.loadedSetlistId ? <em className="rp-lib__live">ON PEDAL</em> : <IconButton label="Load setlist on pedal" onClick={() => void store.loadSetlistOnPedal(list.id)}><Play size={14}/></IconButton>}
          <span className="rp-grow"/>
          <IconButton label="Sort setlist A–Z" disabled={list.items.length < 2} onClick={() => sortList("name")}><ArrowDownAZ size={14}/></IconButton>
          <IconButton label="Sort setlist by colour" disabled={list.items.length < 2} onClick={() => sortList("colour")}><Palette size={14}/></IconButton>
          <button className={cn("rp-btn rp-lib__save", dirty ? "rp-btn--pri" : "rp-lib__save--clean")} disabled={!dirty} onClick={() => void save()}><Save size={14}/> SAVE</button>
        </header>
        <ol className="rp-lib__rows">{list.items.map((item, index) => { const rig = rigOf(item.rigId, item.title); const current = Boolean(rig && rig.id === currentId); return <li key={item.id} data-lib-slot={index} className={cn(current && "current", picked.includes(item.id) && "picked", slot === index && "drop-before", slot === list.items.length && index === list.items.length - 1 && "drop-after", dragged.includes(item.id) && "drag-source")}
          onPointerDown={(event) => { if (!(event.target as HTMLElement).closest("button")) drag.start(event, () => rowsPayload(item.id)); }}
          onClick={(event) => { if (drag.consumeClick() || (event.target as HTMLElement).closest("button, input")) return; pick(item.id, index, event); }}>
          <span className="rp-lib__grip" aria-hidden="true"><GripVertical size={14}/></span>
          <b>{String(index + 1).padStart(2, "0")}</b>
          {rig ? <RigColourButton rigId={rig.id} colour={rig.color} name={item.title}/> : <i style={{ background: colourOf(item.rigId, item.title) }}/>}
          {rig ? <EditableName textClassName="rp-lib__name" label="Rig name" value={item.title} taken={rigNames} editing={rowNaming === item.id} onEditingChange={(on) => setRowNaming(on ? item.id : null)} onRename={(name) => store.renameRig(rig.id, name)}/> : <span className="rp-lib__name">{item.title}</span>}
          <IconButton label={`Rename ${item.title}`} disabled={!rig} onClick={() => setRowNaming(item.id)}><Pencil size={13}/></IconButton>
          {rig && <CloudUploadButton rigId={rig.id} name={item.title}/>}
          {current ? <em>LOADED</em> : <IconButton label={`Load ${item.title}`} disabled={!rig} onClick={() => rig && load(rig.id)}><Play size={13}/></IconButton>}
          <IconButton label={`Move ${item.title} up`} disabled={index === 0} onClick={() => store.moveSetlistItem(index, index - 1)}><span aria-hidden="true">↑</span></IconButton>
          <IconButton label={`Move ${item.title} down`} disabled={index === list.items.length - 1} onClick={() => store.moveSetlistItem(index, index + 1)}><span aria-hidden="true">↓</span></IconButton>
          <IconButton label={`Remove ${item.title}`} onClick={() => store.removeSetlistItem(item.id)}><X size={14}/></IconButton>
        </li>; })}</ol>
        {list.items.length ? <div className="rp-lib__tail" data-lib-slot-end={list.items.length} aria-hidden="true"/> : <div className={cn("rp-lib__empty", slot === 0 && "drop-into")} data-lib-slot-end={0} aria-hidden="true"><Plus size={18}/></div>}
      </> : <div className="rp-lib__empty" aria-hidden="true"/>}
    </section>
    <aside className="rp-lib__col" aria-label="All rigs">
      <header className="rp-lib__head"><span>RIGS</span><small>{store.rigs.length}</small><MyCloudUploadsButton/></header>
      <label className="rp-search rp-lib__search"><Search size={13}/><Input aria-label="Search rigs" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search"/></label>
      {sortBar}
      <ol className="rp-lib__list rp-lib__rigs">{rigs.map((rig) => { const current = rig.id === currentId; const naming = rigNaming?.rigId === rig.id ? rigNaming.kind : null; return <li key={rig.id} className={cn(current && "current")}>
        {naming === "copy"
          ? <NameField label="New rig name" taken={rigNames} value="" initialText={suggestCopy(0)} suggest={suggestCopy} placeholder={`${rig.name} copy`} onSubmit={async (name) => { await store.duplicateRig(name); setRigNaming(null); }} onCancel={() => setRigNaming(null)}/>
          : naming === "rename"
            ? <EditableName label="Rig name" value={rig.name} taken={rigNames} suggest={current ? suggest : undefined} editing onEditingChange={(on) => setRigNaming(on ? { rigId: rig.id, kind: "rename" } : null)} onRename={(name) => store.renameRig(rig.id, name)}/>
            : <><RigColourButton rigId={rig.id} colour={rig.color} name={rig.name}/><button className="rp-lib__add" disabled={!list} onPointerDown={(event) => drag.start(event, { kind: "rig", rigIds: [rig.id], label: rig.name, colour: rig.color })} onClick={() => { if (!drag.consumeClick()) store.addRigToSetlist(rig.id); }} onDoubleClick={() => setRigNaming({ rigId: rig.id, kind: "rename" })} aria-label={`Add ${rig.name} to setlist`}><span>{rig.name}</span><Plus size={13}/></button></>}
        {!naming && <span className="rp-lib__rigtools">
          {current ? <em>LOADED</em> : <IconButton label={`Load ${rig.name}`} onClick={() => load(rig.id)}><Play size={13}/></IconButton>}
          <IconButton label={`Rename ${rig.name}`} onClick={() => setRigNaming({ rigId: rig.id, kind: "rename" })}><Pencil size={13}/></IconButton>
          <IconButton label={`Duplicate ${rig.name}`} disabled={!current} onClick={() => setRigNaming({ rigId: rig.id, kind: "copy" })}><Copy size={13}/></IconButton>
          <CloudUploadButton rigId={rig.id} name={rig.name}/>
          <ConfirmButton label={`Delete ${rig.name}`} disabled={current} onConfirm={() => void store.deleteRig(rig.id)}><Trash2 size={13}/></ConfirmButton>
        </span>}
      </li>; })}</ol>
    </aside>
    {drag.payload && drag.point && <div className={cn("rp-lib__ghost", drag.payload.rigIds.length > 1 && "rp-lib__ghost--stack", drag.target && "rp-lib__ghost--over")} aria-hidden="true"
      style={{ left: drag.point.x - (drag.grab?.dx ?? 0), top: drag.point.y - (drag.grab?.dy ?? 0), width: Math.min(drag.grab?.width ?? 280, 560), minHeight: drag.grab?.height }}>
      <GripVertical size={14}/><i style={{ background: drag.payload.colour }}/><span>{drag.payload.label}</span>
      {drag.target?.kind === "setlist" && (drag.copy || drag.payload.kind === "rig") && <b className="rp-lib__ghost-tag"><Plus size={12}/></b>}
      {drag.payload.rigIds.length > 1 && <b className="rp-lib__ghost-tag">{drag.payload.rigIds.length}</b>}
    </div>}
  </div>;
}

/** LIBRARY · RIGS, every rig on the pedal as a plain row. Actions: load, rename, duplicate (current), delete. */
