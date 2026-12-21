import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useRef, useState } from "react";
import { deviceApi } from "../services/device-api";
import { deviceErrorDetail } from "../services/device-errors";
import { useAppStore } from "../stores/app-store";

const CLOUD = "/Evil/Cloud/Master";
const POLL_MS = 3000;
const POLL_LIMIT = 100; // five minutes to finish signing in in the browser

async function signedInOnPedal(): Promise<boolean> {
  if (!deviceApi.isNative()) return true;
  return (await deviceApi.properties(CLOUD).catch(() => ({} as Record<string, unknown>))).isloggedIn === true;
}

/** Asks the pedal for its login link and opens it in the browser. Returns the link ("" if the pedal gave none). */
export async function openCloudSignIn(): Promise<string> {
  const url = await deviceApi.startCloudSignIn();
  if (url) await openUrl(url).catch(() => undefined);
  return url;
}

/** HeadRush Cloud sign-in without the pedal's screen: the pedal makes a login link, the browser opens it, and
 *  the hook watches the pedal until it is signed in. */
export function useCloudAccount() {
  const store = useAppStore();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => { let disposed = false; void signedInOnPedal().then((value) => { if (!disposed) setSignedIn(value); }); return () => { disposed = true; window.clearTimeout(timer.current); }; }, []);
  const watch = (left: number) => {
    timer.current = window.setTimeout(async () => {
      if (await signedInOnPedal()) { setSignedIn(true); setWaiting(false); setLink(""); void store.refreshPage("tone-cloud", "manual"); return; }
      if (left > 1) watch(left - 1); else setWaiting(false);
    }, POLL_MS);
  };
  const signIn = async () => {
    setError(null); setWaiting(true);
    try {
      const url = await openCloudSignIn();
      setLink(url);
      store.addDiagnostic({ level: "info", source: "HeadRush Cloud", message: url ? "Opened the sign-in page" : "Started sign-in on the pedal" });
      window.clearTimeout(timer.current); watch(POLL_LIMIT);
    } catch (failure) {
      setWaiting(false); setError(deviceErrorDetail(failure));
    }
  };
  return { signedIn, waiting, link, error, signIn };
}
