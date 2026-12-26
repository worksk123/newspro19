"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, RefreshCw, Trash2, Upload } from "lucide-react";
import { deleteRow, listMedia, saveRow } from "@/app/admin/actions";
import { upload } from "@/lib/upload";
import type { Media } from "@/lib/types";
import { ConfirmButton, Dialog, L, useToast } from "./ui";

const thumb = (m: Media) => (m.width > 400 && /\.(webp|jpg)$/.test(m.url) ? m.url.replace(/\.(webp|jpg)$/, "-w400.$1") : m.url);
export function Library({ onPick, canReplace }: { onPick?: (m: Media) => void; canReplace?: boolean }) {
  const toast = useToast(), [items, setItems] = useState<Media[]>([]), [total, setTotal] = useState(0), [page, setPage] = useState(1), [q, setQ] = useState(""), [busy, setBusy] = useState(""), [loading, setLoading] = useState(true), [edit, setEdit] = useState<Media | null>(null), [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null), swap = useRef<HTMLInputElement>(null), seq = useRef(0);
  const load = useCallback(async (s: string, p: number) => { const n = ++seq.current; setLoading(true); try { const r = await listMedia(s, p); if (n !== seq.current) return; setItems((o) => (p === 1 ? r.items : [...o, ...r.items.filter((x) => !o.some((y) => y.id === x.id))])); setTotal(r.total); setPage(p); } catch { toast("The library could not load. Try again.", true); } setLoading(false); }, [toast]);
  useEffect(() => { const t = setTimeout(() => load(q, 1), q ? 250 : 0); return () => clearTimeout(t); }, [q, load]);
  const add = async (files: File[]) => {
    let ok = 0;
    for (const [i, f] of files.entries()) { setBusy(`Uploading ${i + 1} of ${files.length}`); const r = await upload<Media>(f); if (r.ok) { ok++; setItems((o) => [r.data!, ...o]); setTotal((t) => t + 1); if (onPick && files.length === 1) onPick(r.data!); } else toast(r.error, true); }
    setBusy(""); if (ok) toast(ok === 1 ? "Image uploaded." : `${ok} images uploaded.`);
  };
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }} className={over ? "outline-3 outline-dashed outline-link outline-offset-4" : ""}>
      <div className="mb-5 flex flex-wrap gap-3"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search images" placeholder="Search by file name, alt text or caption" className="field min-w-0 flex-1 basis-56" /><button type="button" disabled={!!busy} className="btn btn-primary" onClick={() => file.current?.click()}><Upload size={18} />{busy || "Upload images"}</button></div>
      <input ref={file} data-testid="media-file" type="file" hidden multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
      {!items.length ? <p className="py-10 text-center text-muted">{loading ? "Loading…" : q ? "No images match. Try another word." : "No images yet. Upload some, or drop files here."}</p> : null}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{items.map((m) => <li key={m.id}><button type="button" onClick={() => (onPick ? onPick(m) : setEdit(m))} className="block w-full text-left"><img src={thumb(m)} alt={m.alt_text || m.file_name} loading="lazy" className="aspect-square w-full bg-surface object-cover" /><span className="mt-1.5 block truncate">{m.file_name}</span><span className="text-[.87rem] text-muted">{m.width} × {m.height}{m.alt_text ? "" : ", no alt text"}</span></button></li>)}</ul>
      {items.length < total ? <div className="mt-6 text-center"><button type="button" disabled={loading} className="btn btn-line" onClick={() => load(q, page + 1)}>Show more</button></div> : null}
      {edit ? <Dialog wide title={edit.file_name} onClose={() => setEdit(null)}><div className="grid gap-6 md:grid-cols-2">
        <img src={edit.url} alt={edit.alt_text} className="max-h-[60dvh] w-full bg-surface object-contain" />
        <div className="grid content-start gap-4">
          <L label="Alt text" hint="Describes the picture for people who cannot see it."><input className="field" maxLength={300} value={edit.alt_text} onChange={(e) => setEdit({ ...edit, alt_text: e.target.value })} /></L>
          <L label="Caption"><textarea className="field" rows={3} maxLength={500} value={edit.caption} onChange={(e) => setEdit({ ...edit, caption: e.target.value })} /></L>
          <button type="button" className="btn btn-primary" onClick={async () => { const r = await saveRow("media", edit.id, { alt_text: edit.alt_text, caption: edit.caption }); if (r.ok) { setItems((o) => o.map((x) => (x.id === edit.id ? edit : x))); toast("Image details saved."); setEdit(null); } else toast(r.error, true); }}>Save details</button>
          <p className="text-muted">{edit.width} × {edit.height}, {Math.round(edit.size_bytes / 1024)} KB</p>
          <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-line btn-sm" onClick={async () => { await navigator.clipboard.writeText(edit.url); toast("Image address copied."); }}><Copy size={16} />Copy URL</button>
            {canReplace ? <button type="button" className="btn btn-line btn-sm" onClick={() => swap.current?.click()}><RefreshCw size={16} />Replace</button> : null}
            <ConfirmButton title="Delete this image?" body="Articles that use it will show a gap. This cannot be undone." label="Delete image" action={async () => { const r = await deleteRow("media", edit.id); if (r.ok) { setItems((o) => o.filter((x) => x.id !== edit.id)); setTotal((t) => t - 1); toast("Image deleted."); setEdit(null); } else toast(r.error, true); }}><Trash2 size={16} />Delete</ConfirmButton></div>
          {canReplace ? <p className="text-[.9rem] text-muted">Replace swaps the picture everywhere it is used.</p> : null}
          <input ref={swap} type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const r = await upload<Media>(f, { replace: edit.id }); if (r.ok) { setItems((o) => o.map((x) => (x.id === edit.id ? r.data! : x))); setEdit(r.data!); toast("Image replaced everywhere."); } else toast(r.error, true); }} />
        </div></div></Dialog> : null}
    </div>
  );
}
export function PickDialog({ onPick, onClose }: { onPick: (m: Media) => void; onClose: () => void }) { return <Dialog wide title="Choose an image" onClose={onClose}><Library onPick={(m) => { onPick(m); onClose(); }} /></Dialog>; }
export function ImageField({ label, value, onChange, hint, contain }: { label: string; value: string | null; onChange: (url: string, m?: Media) => void; hint?: string; contain?: boolean }) {
  const [open, setOpen] = useState(false);
  return <div className="grid gap-1.5"><span className="font-semibold">{label}</span>{value ? <img src={value} alt="" className={`max-h-52 w-full bg-surface ${contain ? "h-24 object-contain p-3" : "object-cover"}`} /> : null}<div className="flex gap-2"><button type="button" className="btn btn-line btn-sm" onClick={() => setOpen(true)}>{value ? "Change image" : "Choose image"}</button>{value ? <button type="button" className="btn btn-line btn-sm" onClick={() => onChange("")}>Remove</button> : null}</div>{hint ? <span className="text-[.88rem] text-muted">{hint}</span> : null}{open ? <PickDialog onClose={() => setOpen(false)} onPick={(m) => onChange(m.url, m)} /> : null}</div>;
}
