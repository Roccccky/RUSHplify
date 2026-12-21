import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";

/** The window the layout is drawn for. The app opens at this size and cannot get smaller; a larger window
 *  scales everything up (text, icons, spacing) instead of only spreading the panels apart. */
export const BASE_SIZE = { width: 1280, height: 800 } as const;

/** Zoom for a window of `width` × `height` logical pixels: the base fits, never below 1, two decimals. */
export function scaleFor(width: number, height: number): number {
  if (!(width > 0) || !(height > 0)) return 1;
  return Math.max(1, Math.floor(Math.min(width / BASE_SIZE.width, height / BASE_SIZE.height) * 100) / 100);
}

/** Desktop app only: keeps the webview zoom in step with the window size. The browser demo is left alone. */
export async function followWindowSize(): Promise<void> {
  if (!isTauri()) return;
  const window = getCurrentWindow(); const webview = getCurrentWebview();
  let current = 0;
  const apply = async () => {
    const size = (await window.innerSize()).toLogical(await window.scaleFactor());
    const next = scaleFor(size.width, size.height);
    if (next === current) return;
    current = next;
    await webview.setZoom(next);
  };
  await apply();
  await window.onResized(() => { void apply().catch(() => undefined); });
}
