import { Cloud, CloudUpload, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Dialog, IconButton, Input, Select } from "../components/ui";
import { deviceApi } from "../services/device-api";
import { mapHeadRushCloud, useAppStore } from "../stores/app-store";
import type { CloudTone } from "../domain/types";
import { ConfirmButton } from "../components/rp/confirm-button";
import { useCloudAccount } from "./cloud-account";
import { deviceErrorDetail } from "../services/device-errors";

/** Cloud with an arrow: uploads one stored rig to the signed-in HeadRush Cloud account. Only name and genre are
 *  required; artist, track and description are optional. Signed out, the dialog opens the sign-in page. */
export function CloudUploadButton({ rigId, name }: { rigId: string; name: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <IconButton label={`Upload ${name} to HeadRush Cloud`} onClick={(event) => { event.stopPropagation(); setOpen(true); }}><CloudUpload size={13}/></IconButton>
    {open && <CloudUploadDialog rigId={rigId} name={name} onClose={() => setOpen(false)}/>}
  </>;
}

type State = { kind: "form" } | { kind: "busy" } | { kind: "done" } | { kind: "error"; message: string };

function CloudUploadDialog({ rigId, name, onClose }: { rigId: string; name: string; onClose: () => void }) {
  const store = useAppStore();
  const account = useCloudAccount();
  const signedIn = account.signedIn === true;
  const [title, setTitle] = useState(name);
  const [genre, setGenre] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const [artist, setArtist] = useState("");
  const [track, setTrack] = useState("");
  const [description, setDescription] = useState("");
  const [state, setState] = useState<State>({ kind: "form" });
  useEffect(() => { if (!signedIn) return; let disposed = false; void deviceApi.cloudGenres().then((items) => { if (!disposed) setGenres(items); }).catch(() => undefined); return () => { disposed = true; }; }, [signedIn]);
  const ready = Boolean(title.trim() && genre) && state.kind !== "busy";
  const upload = async () => {
    if (!ready) return;
    setState({ kind: "busy" });
    try {
      await deviceApi.uploadRigToCloud(rigId, { name: title, genre, artist, track, description });
      await deviceApi.confirmCloudUpload(title);
      store.addDiagnostic({ level: "info", source: "HeadRush Cloud", message: `Uploaded ${title.trim()}` });
      setState({ kind: "done" });
    } catch (error) {
      store.addDiagnostic({ level: "warning", source: "HeadRush Cloud", message: `Could not upload ${title.trim()}`, detail: deviceErrorDetail(error) });
      setState({ kind: "error", message: error instanceof Error ? error.message : "Upload failed" });
    }
  };
  if (!signedIn) return <CloudSignInDialog account={account} onClose={onClose}/>;
  if (state.kind === "done") return <Dialog open onClose={onClose} title="Uploaded" width="380px" footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
    <div className="rp-cloudup"><i className="rp-dot on" aria-hidden="true"/><strong>{title.trim()}</strong><small>HeadRush Cloud · My content</small></div>
  </Dialog>;
  return <Dialog open onClose={onClose} title="Upload to HeadRush Cloud" width="420px"
    footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!ready} onClick={() => void upload()}>{state.kind === "busy" ? "Uploading…" : "Upload"}</Button></>}>
    <form className="rp-cloudup__form" onSubmit={(event) => { event.preventDefault(); void upload(); }}>
      <label><span>NAME</span><Input aria-label="Cloud name" autoFocus maxLength={40} value={title} onChange={(event) => setTitle(event.target.value)}/></label>
      <label><span>GENRE</span><Select aria-label="Genre" value={genre} onChange={(event) => setGenre(event.target.value)}>
        <option value="">—</option>{genres.map((item) => <option key={item} value={item}>{item}</option>)}
      </Select></label>
      <label><span>ARTIST</span><Input aria-label="Artist" maxLength={140} value={artist} onChange={(event) => setArtist(event.target.value)}/></label>
      <label><span>TRACK</span><Input aria-label="Track" maxLength={140} value={track} onChange={(event) => setTrack(event.target.value)}/></label>
      <label><span>NOTE</span><textarea aria-label="Description" rows={3} maxLength={280} value={description} onChange={(event) => setDescription(event.target.value)}/></label>
      {state.kind === "error" && <span className="rp-cloudup__error" role="alert">{state.message}</span>}
    </form>
  </Dialog>;
}

type CloudAccount = ReturnType<typeof useCloudAccount>;

/** Signed out: one button opens the pedal's sign-in page in the browser; the LED turns on once the pedal is in. */
function CloudSignInDialog({ account, onClose }: { account: CloudAccount; onClose: () => void }) {
  const checking = account.signedIn === null;
  return <Dialog open onClose={onClose} title="HeadRush Cloud" width="380px"
    footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={checking || account.waiting} onClick={() => void account.signIn()}>{account.waiting ? "Waiting for sign-in…" : "Sign in"}</Button></>}>
    <div className="rp-cloudup">
      <i className={account.waiting ? "rp-dot busy" : "rp-dot"} aria-label={checking ? "Checking" : "Signed out"}/>
      {account.link && <a className="rp-cloudup__link" href={account.link} target="_blank" rel="noreferrer">{account.link.replace(/^https:\/\//, "")}</a>}
      {account.error && <span role="alert">{account.error}</span>}
    </div>
  </Dialog>;
}

/** Cloud button of the RIGS column: the rigs this account uploaded, with their cloud picture, and delete. */
export function MyCloudUploadsButton() {
  const [open, setOpen] = useState(false);
  return <>
    <IconButton label="My HeadRush Cloud uploads" onClick={() => setOpen(true)}><Cloud size={14}/></IconButton>
    {open && <MyCloudUploadsDialog onClose={() => setOpen(false)}/>}
  </>;
}

function MyCloudUploadsDialog({ onClose }: { onClose: () => void }) {
  const store = useAppStore();
  const account = useCloudAccount();
  const [items, setItems] = useState<CloudTone[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    setError(null);
    try { setItems(mapHeadRushCloud(await deviceApi.listMyCloudUploads())); }
    catch (failure) { setItems([]); setError(deviceErrorDetail(failure)); }
  };
  useEffect(() => { if (account.signedIn) void load(); }, [account.signedIn]);
  const remove = async (item: CloudTone) => {
    try {
      await deviceApi.deleteCloudItem(String(item.remoteId));
      store.addDiagnostic({ level: "info", source: "HeadRush Cloud", message: `Removed ${item.title} from HeadRush Cloud` });
      setItems((list) => list?.filter((entry) => entry.id !== item.id) ?? null);
    } catch (failure) { setError(deviceErrorDetail(failure)); }
  };
  if (account.signedIn === false) return <CloudSignInDialog account={account} onClose={onClose}/>;
  return <Dialog open onClose={onClose} title="My HeadRush Cloud uploads" width="480px" footer={<Button onClick={onClose}>Close</Button>}>
    {error && <p className="rp-cloudup__error" role="alert">{error}</p>}
    {items === null ? <div className="rp-cloudup"><i className="rp-dot busy" aria-label="Loading"/></div>
      : items.length === 0 ? <div className="rp-cloudup"><i className="rp-dot" aria-hidden="true"/><small>—</small></div>
      : <ol className="rp-cloudup__list" aria-label="Uploads">{items.map((item) => <li key={item.id}>
        {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy"/> : <span className="rp-cloudup__noimg" aria-hidden="true"><Cloud size={16}/></span>}
        <span className="rp-cloudup__meta"><strong>{item.title}</strong><small>{[item.tags.find((tag) => tag !== "Rig" && tag !== "Clone"), `↓ ${item.downloads}`].filter(Boolean).join(" · ")}</small></span>
        <ConfirmButton className="rp-ibtn--sm" label={`Delete ${item.title} from HeadRush Cloud`} onConfirm={() => void remove(item)}><Trash2 size={14}/></ConfirmButton>
      </li>)}</ol>}
  </Dialog>;
}
