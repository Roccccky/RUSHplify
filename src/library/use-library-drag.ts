import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

/** What is being dragged: rows of the selected setlist, or a rig from the rig column. */
export type LibraryDragPayload =
  | { kind: "rows"; itemIds: string[]; rigIds: string[]; label: string; colour: string }
  | { kind: "rig"; rigIds: string[]; label: string; colour: string };

/** Where it lands: before row `index` of the selected setlist, or onto a setlist in the left column. */
export type LibraryDropTarget = { kind: "slot"; index: number } | { kind: "setlist"; id: string };

const EDGE = 44;

/** Target under the pointer. Rows carry `data-lib-slot` (upper half = before, lower half = after),
 *  the empty area below them `data-lib-slot-end`, setlists `data-lib-setlist`. */
export function libraryTargetAt(clientX: number, clientY: number): LibraryDropTarget | null {
  const element = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
  const setlist = element?.closest<HTMLElement>("[data-lib-setlist]");
  if (setlist?.dataset.libSetlist) return { kind: "setlist", id: setlist.dataset.libSetlist };
  const row = element?.closest<HTMLElement>("[data-lib-slot]");
  if (row) {
    const index = Number.parseInt(row.dataset.libSlot ?? "", 10);
    if (!Number.isInteger(index)) return null;
    const box = row.getBoundingClientRect();
    return { kind: "slot", index: box.height && clientY > box.top + box.height / 2 ? index + 1 : index };
  }
  const end = element?.closest<HTMLElement>("[data-lib-slot-end]");
  const index = Number.parseInt(end?.dataset.libSlotEnd ?? "", 10);
  return Number.isInteger(index) ? { kind: "slot", index } : null;
}

/** Pointer drag for LIBRARY · SETLISTS. Starts after 6 px, ⌥/Alt held = copy, Esc cancels,
 *  columns scroll when the pointer nears their top or bottom edge. */
export function useLibraryDrag(onDrop: (payload: LibraryDragPayload, target: LibraryDropTarget, copy: boolean) => void, canDrop: (payload: LibraryDragPayload, target: LibraryDropTarget) => boolean) {
  const [payload, setPayload] = useState<LibraryDragPayload | null>(null);
  const [target, setTarget] = useState<LibraryDropTarget | null>(null);
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const [copy, setCopy] = useState(false);
  /** Where the dragged bar was grabbed, so the ghost sits under the pointer like the bar itself. */
  const [grab, setGrab] = useState<{ dx: number; dy: number; width: number; height: number } | null>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const suppressClick = useRef(false);
  const handlers = useRef({ onDrop, canDrop });
  handlers.current = { onDrop, canDrop };

  const reset = () => {
    cleanup.current?.();
    cleanup.current = null;
    document.body.classList.remove("rp-dragging");
    setPayload(null); setTarget(null); setPoint(null); setCopy(false); setGrab(null);
  };
  useEffect(() => () => cleanup.current?.(), []);

  const start = (event: ReactPointerEvent<HTMLElement>, next: LibraryDragPayload | (() => LibraryDragPayload)) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest("[data-no-lib-drag], input, textarea")) return;
    cleanup.current?.();
    const origin = { x: event.clientX, y: event.clientY };
    const box = event.currentTarget.getBoundingClientRect();
    const bar = { dx: origin.x - box.left, dy: origin.y - box.top, width: box.width, height: box.height };
    const pointerId = event.pointerId;
    let active: LibraryDragPayload | null = null;
    let latest: LibraryDropTarget | null = null;
    let last = origin;
    let alt = event.altKey;
    let frame = 0;
    const resolve = (x: number, y: number) => {
      const candidate = active ? libraryTargetAt(x, y) : null;
      latest = active && candidate && handlers.current.canDrop(active, candidate) ? candidate : null;
      setTarget(latest);
    };
    const scroll = () => {
      frame = 0;
      if (!active) return;
      const column = (document.elementFromPoint(last.x, last.y) as HTMLElement | null)?.closest<HTMLElement>(".rp-lib__col");
      if (column) {
        const box = column.getBoundingClientRect();
        const step = last.y < box.top + EDGE ? -Math.ceil((box.top + EDGE - last.y) / 4) : last.y > box.bottom - EDGE ? Math.ceil((last.y - box.bottom + EDGE) / 4) : 0;
        if (step && column.scrollHeight > column.clientHeight) { column.scrollTop += step; resolve(last.x, last.y); }
        if (step) frame = requestAnimationFrame(scroll);
      }
    };
    const move = (moved: PointerEvent) => {
      if (moved.pointerId !== pointerId) return;
      last = { x: moved.clientX, y: moved.clientY };
      if (!active) {
        if (Math.hypot(last.x - origin.x, last.y - origin.y) < 6) return;
        active = typeof next === "function" ? next() : next;
        window.getSelection()?.removeAllRanges();
        document.body.classList.add("rp-dragging");
        setGrab(bar);
        setPayload(active);
      }
      moved.preventDefault();
      alt = moved.altKey; setCopy(alt);
      setPoint(last);
      resolve(last.x, last.y);
      if (!frame) frame = requestAnimationFrame(scroll);
    };
    const finish = (ended: PointerEvent) => {
      if (ended.pointerId !== pointerId) return;
      const dragged = active;
      if (dragged) {
        ended.preventDefault();
        suppressClick.current = true;
        window.setTimeout(() => { suppressClick.current = false; }, 0);
        const candidate = libraryTargetAt(ended.clientX, ended.clientY);
        const at = candidate && handlers.current.canDrop(dragged, candidate) ? candidate : latest;
        reset();
        if (at) handlers.current.onDrop(dragged, at, ended.altKey || alt);
        return;
      }
      reset();
    };
    const key = (pressed: KeyboardEvent) => {
      if (pressed.key === "Escape" && active) { pressed.preventDefault(); reset(); return; }
      if (pressed.key === "Alt") { alt = pressed.type === "keydown"; setCopy(alt); }
    };
    const cancel = (cancelled: PointerEvent) => { if (cancelled.pointerId === pointerId) reset(); };
    window.addEventListener("pointermove", move, { passive: false, capture: true });
    window.addEventListener("pointerup", finish, { passive: false, capture: true });
    window.addEventListener("pointercancel", cancel, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("keyup", key, true);
    cleanup.current = () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", finish, true);
      window.removeEventListener("pointercancel", cancel, true);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("keyup", key, true);
    };
  };

  /** True once right after a drag, so the click that ends it does not also act. */
  const consumeClick = () => {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    return true;
  };

  return { payload, target, point, copy, grab, start, consumeClick };
}
