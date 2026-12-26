"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Eye, Plus, Trash2, X } from "lucide-react";
import { saveArticle, type ArticleInput, type Intent } from "@/app/admin/actions";
import type { Doc, GalleryImage, Role, Status } from "@/lib/types";
import { docText, slugify } from "@/lib/format";
import { RichEditor, type EditorHandle } from "./RichEditor";
import { ImageField, PickDialog } from "./media";
import { ConfirmButton, Dialog, L, Toggle, useToast } from "./ui";
import { Badge } from "./bits";

export type Draft = Omit<ArticleInput, "gallery"> & { gallery: GalleryImage[] };
type Meta = { id: string | null; version: number | null; status: Status; updated_at: string | null };
type Opt = { id: string; name: string; parent_id?: string | null };
type Rev = { id: string; title: string; subtitle: string; excerpt: string; content: Doc; status: string; when: string; by: string };
const local = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const Box = ({ title, children, open = true }: { title: string; children: React.ReactNode; open?: boolean }) => <details open={open} className="rounded-md border border-line bg-raised"><summary className="px-4 py-3 font-bold">{title}</summary><div className="grid gap-4 border-t border-line p-4">{children}</div></details>;
const said: Record<Intent, string> = { save: "Article saved.", publish: "Article published.", schedule: "Article scheduled.", unpublish: "Article unpublished. It is a draft again.", review: "Sent to the editors for review.", trash: "Article moved to trash.", restore: "Article restored as a draft." };

export function ArticleEditor({ initial, tags: tags0, meta: meta0, categories, authors, revisions, role, allTags, siteHost }: { initial: Draft; tags: string[]; meta: Meta; categories: Opt[]; authors: Opt[]; revisions: Rev[]; role: Role; allTags: string[]; siteHost: string }) {
  const toast = useToast(), router = useRouter(), editor = role !== "author";
  const [d, setD] = useState(initial), [tags, setTags] = useState(tags0), [tag, setTag] = useState(""), [meta, setMeta] = useState(meta0), [state, setState] = useState<"clean" | "dirty" | "saving" | "error">("clean"), [slugTouched, setSlugTouched] = useState(!!meta0.id && !!initial.slug), [backup, setBackup] = useState<{ d: Draft; tags: string[] } | null>(null), [rev, setRev] = useState<Rev | null>(null), [pick, setPick] = useState(false), [when, setWhen] = useState(local(initial.published_at));
  const rich = useRef<EditorHandle>(null), latest = useRef({ d, tags, meta }), busy = useRef<Promise<boolean> | null>(null), edits = useRef(0), key = useRef(`np-article-${meta0.id ?? "new"}`);
  latest.current = { d, tags, meta };
  const live = meta.status === "published" || meta.status === "scheduled", locked = !editor && live, set = (p: Partial<Draft>) => { setD((o) => ({ ...o, ...p })); touch(); };
  function touch() { edits.current++; setState("dirty"); }

  useEffect(() => {
    try { const b = JSON.parse(localStorage.getItem(key.current) ?? "null"); if (b && JSON.stringify(b.d) !== JSON.stringify(initial) && (!meta0.updated_at || b.at > +new Date(meta0.updated_at))) setBackup(b); } catch {}
  }, []); // eslint-disable-line
  useEffect(() => { if (state !== "dirty") return; const t = setTimeout(() => { try { localStorage.setItem(key.current, JSON.stringify({ d, tags, at: Date.now() })); } catch {} }, 600); return () => clearTimeout(t); }, [d, tags, state]);
  useEffect(() => { const f = (e: BeforeUnloadEvent) => { if (state === "dirty" || state === "saving") e.preventDefault(); }; addEventListener("beforeunload", f); return () => removeEventListener("beforeunload", f); }, [state]);

  const save = useCallback(async (intent: Intent, quiet = false, patch: Partial<Draft> = {}): Promise<boolean> => {
    while (busy.current) await busy.current;
    const job = (async () => {
      const { d, tags, meta } = latest.current, n = edits.current; setState("saving");
      let r; try { r = await saveArticle(meta.id, meta.version, { ...d, ...patch }, tags, intent); } catch { r = { ok: false as const, error: "Could not reach the server. Your text is kept in this browser." }; }
      if (!r.ok) { setState(intent === "save" ? "error" : "dirty"); toast(r.error, true); return false; }
      const s = r.data!, m = { id: s.id, version: s.version, status: s.status as Status, updated_at: s.updated_at };
      setMeta(m); latest.current.meta = m; setD((o) => ({ ...o, slug: o.slug === d.slug ? s.slug : o.slug, published_at: s.published_at })); setWhen(local(s.published_at)); setSlugTouched(true);
      try { localStorage.removeItem(key.current); } catch {}
      if (!meta.id) { key.current = `np-article-${s.id}`; window.history.replaceState(null, "", `/admin/articles/${s.id}`); }
      setState(edits.current === n ? "clean" : "dirty");
      if (!quiet) toast(s.status === "scheduled" && intent === "publish" ? said.schedule : said[intent]);
      return true;
    })();
    busy.current = job; try { return await job; } finally { busy.current = null; }
  }, [toast]);

  // Drafts save themselves. A live story changes only when someone presses Update.
  useEffect(() => { if (state !== "dirty" || live || meta.status === "trash" || (!d.title.trim() && !docText(d.content).trim())) return; const t = setTimeout(() => save("save", true), 3500); return () => clearTimeout(t); }, [state, d, tags, live, meta.status, save]);

  const addTag = (s: string) => { const v = s.trim().replace(/,$/, ""); if (v && !tags.some((t) => t.toLowerCase() === v.toLowerCase())) { setTags([...tags, v]); touch(); } setTag(""); };
  const words = useMemo(() => docText(d.content).split(/\s+/).filter(Boolean).length, [d.content]), kw = d.focus_keyword.trim().toLowerCase();
  const seoT = d.seo_title || d.title, seoD = d.seo_description || d.excerpt || d.subtitle;
  const checks: [boolean, string][] = [[seoT.length >= 20 && seoT.length <= 65, `Title is ${seoT.length} characters. Aim for 20 to 65.`], [seoD.length >= 70 && seoD.length <= 160, `Description is ${seoD.length} characters. Aim for 70 to 160.`], [!!d.featured_image && !!d.image_alt, "Featured image has alt text."], [words >= 150, `The story is ${words} words. Aim for 150 or more.`], ...(kw ? ([[seoT.toLowerCase().includes(kw), "Keyword is in the title."], [docText(d.content).slice(0, 700).toLowerCase().includes(kw), "Keyword is near the start of the story."]] as [boolean, string][]) : [])];
  const top = categories.filter((c) => !c.parent_id), subs = categories.filter((c) => c.parent_id && c.parent_id === d.category_id);
  const setWhenBoth = (v: string) => { setWhen(v); set({ published_at: v ? new Date(v).toISOString() : null }); }, future = !!d.published_at && +new Date(d.published_at) > Date.now();
  const load = (x: { d: Partial<Draft>; tags?: string[] }) => { setD((o) => ({ ...o, ...x.d })); if (x.tags) setTags(x.tags); if (x.d.content) rich.current?.set(x.d.content as Doc); touch(); };
  const working = state === "saving";

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3"><h1 className="mr-auto text-[1.7rem] font-extrabold">{meta0.id || meta.id ? "Edit article" : "Add new article"}</h1><Badge s={meta.status} /><span role="status" data-testid="save-state" className="text-muted">{state === "saving" ? "Saving…" : state === "dirty" ? (live ? "Changes not published yet" : "Saving soon") : state === "error" ? "Not saved" : meta.id ? "All changes saved" : "Not saved yet"}</span></div>
      {backup ? <div className="mb-5 flex flex-wrap items-center gap-3 border-l-4 border-accent bg-raised p-4"><p className="mr-auto">This browser has newer unsaved text for this article.</p><button className="btn btn-primary btn-sm" onClick={() => { load(backup); setBackup(null); }}>Recover it</button><button className="btn btn-line btn-sm" onClick={() => { try { localStorage.removeItem(key.current); } catch {} setBackup(null); }}>Discard</button></div> : null}
      {locked ? <p className="mb-5 border-l-4 border-accent bg-raised p-4">This article is {meta.status}. Ask an editor to unpublish it if it needs changes.</p> : null}
      <fieldset disabled={locked} className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 content-start gap-5">
          <div className="grid gap-4 rounded-md border border-line bg-raised p-5">
            <textarea aria-label="Headline" placeholder="Headline" rows={1} maxLength={300} value={d.title} onChange={(e) => set({ title: e.target.value.replace(/\n/g, " "), ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })} className="field-sizing-content w-full resize-none bg-transparent font-head text-[1.7rem] font-extrabold leading-snug outline-none placeholder:text-muted/70" />
            <textarea aria-label="Subtitle" placeholder="Subtitle" rows={1} maxLength={500} value={d.subtitle} onChange={(e) => set({ subtitle: e.target.value })} className="field-sizing-content w-full resize-none bg-transparent text-[1.15rem] outline-none placeholder:text-muted/70" />
            <L label="Web address"><span className="flex items-center gap-1"><span className="shrink-0 text-muted max-sm:hidden">{siteHost}/news/</span><input className="field min-w-0" value={d.slug} onChange={(e) => { setSlugTouched(true); set({ slug: e.target.value }); }} onBlur={() => set({ slug: slugify(d.slug) || slugify(d.title) })} /></span></L>
          </div>
          <RichEditor value={d.content as Doc} handle={rich} onChange={(content) => set({ content: content as any })} onTitle={(t) => { if (!latest.current.d.title.trim()) set({ title: t, ...(slugTouched ? {} : { slug: slugify(t) }) }); }} />
          <p className="-mt-3 text-muted">{words} words, about {Math.max(1, Math.ceil(words / 220))} min to read</p>
          <Box title="Short description"><L label="Short description" hint="Shown on cards, in search results and when the story is shared."><textarea className="field" rows={3} maxLength={1000} value={d.excerpt} onChange={(e) => set({ excerpt: e.target.value })} /></L></Box>
          <Box title="More images" open={d.gallery.length > 0}>
            {d.gallery.map((g, i) => <div key={g.src} className="flex gap-3"><img src={g.src} alt="" className="size-24 shrink-0 object-cover" /><div className="grid flex-1 gap-2"><input aria-label="Alt text" placeholder="Alt text" className="field" value={g.alt} onChange={(e) => set({ gallery: d.gallery.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)) })} /><input aria-label="Caption" placeholder="Caption" className="field" value={g.caption} onChange={(e) => set({ gallery: d.gallery.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)) })} /></div><button type="button" aria-label="Remove image" className="self-start p-2" onClick={() => set({ gallery: d.gallery.filter((_, j) => j !== i) })}><X size={18} /></button></div>)}
            <button type="button" className="btn btn-line btn-sm justify-self-start" onClick={() => setPick(true)}><Plus size={16} />Add image</button>{pick ? <PickDialog onClose={() => setPick(false)} onPick={(m) => { if (!d.gallery.some((g) => g.src === m.url)) set({ gallery: [...d.gallery, { src: m.url, alt: m.alt_text, caption: m.caption }] }); }} /> : null}
          </Box>
          <Box title="Search and sharing">
            <div className="bg-surface p-4"><p className="truncate text-[.9rem] text-muted">{siteHost}/news/{d.slug}</p><p className="line-clamp-1 text-[1.1rem] font-semibold text-link">{seoT || "Headline"}</p><p className="line-clamp-2 text-muted">{seoD || "Add a short description."}</p></div>
            <L label="SEO title" hint="Leave empty to use the headline."><input className="field" maxLength={200} value={d.seo_title} onChange={(e) => set({ seo_title: e.target.value })} /></L><L label="Meta description" hint="Leave empty to use the short description."><textarea className="field" rows={2} maxLength={400} value={d.seo_description} onChange={(e) => set({ seo_description: e.target.value })} /></L>
            <div className="grid gap-4 sm:grid-cols-2"><L label="Focus keyword"><input className="field" maxLength={100} value={d.focus_keyword} onChange={(e) => set({ focus_keyword: e.target.value })} /></L><L label="Canonical URL" hint="Only if this story first appeared elsewhere."><input className="field" type="url" value={d.canonical_url} onChange={(e) => set({ canonical_url: e.target.value })} /></L></div>
            <ul className="grid gap-1">{checks.map(([ok, t]) => <li key={t} className={ok ? "" : "text-muted"}><span className={`mr-2 inline-block w-14 font-semibold ${ok ? "text-link" : "text-danger"}`}>{ok ? "Good" : "To do"}</span>{t}</li>)}</ul>
          </Box>
          {revisions.length ? <Box title={`Earlier versions (${revisions.length})`} open={false}><ul className="divide-y divide-line">{revisions.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0"><span className="block truncate font-semibold">{r.title || "Untitled"}</span><span className="text-muted">{r.when}{r.by ? `, ${r.by}` : ""}</span></span><button type="button" className="btn btn-line btn-sm" onClick={() => setRev(r)}>View</button></li>)}</ul></Box> : null}
        </div>
        <div className="grid min-w-0 content-start gap-5 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:self-start xl:overflow-y-auto xl:[scrollbar-width:thin]">
          <section className="grid gap-3 rounded-md border border-line bg-raised p-4">
            <h2 className="font-body text-[1.08rem] font-bold">Publish</h2>
            {editor ? <L label={live ? "Publication date" : "Publication date and time"} hint={live ? undefined : "Leave empty to use the moment you publish. Choose a future time to schedule."}><input type="datetime-local" className="field" value={when} onChange={(e) => setWhenBoth(e.target.value)} /></L> : null}
            {meta.status === "trash" ? <button type="button" className="btn btn-primary" disabled={working} onClick={() => save("restore")}>Restore article</button> : editor ? <>
              {live ? <button type="button" className="btn btn-primary" disabled={working} onClick={() => save(future ? "schedule" : "publish")}>Update article</button> : future ? <button type="button" className="btn btn-primary" disabled={working} onClick={() => save("schedule")}>Schedule publication</button> : <button type="button" className="btn btn-primary" disabled={working} onClick={() => save("publish")}>Publish now</button>}
              {meta.status === "scheduled" ? <button type="button" className="btn btn-line" disabled={working} onClick={() => save("publish", false, { published_at: null })}>Publish now</button> : null}
            </> : <button type="button" className="btn btn-primary" disabled={working} onClick={() => save("review")}>{meta.status === "review" ? "Update submission" : "Submit for review"}</button>}
            <div className="grid grid-cols-2 gap-2">
              {live && editor ? <button type="button" className="btn btn-line" disabled={working} onClick={() => save("unpublish")}>Unpublish</button> : meta.status !== "trash" ? <button type="button" className="btn btn-line" disabled={working} onClick={() => save("save")}>Save draft</button> : null}
              <button type="button" className="btn btn-line" onClick={async () => { const w = window.open("about:blank", "_blank"); if ((live && editor) || (await save("save", true))) { const u = `/admin/articles/${latest.current.meta.id}/preview`; w ? (w.location.href = u) : router.push(u); } else w?.close(); }}><Eye size={17} />Preview</button>
            </div>
            {live && state === "dirty" ? <p className="text-[.9rem] text-muted">Preview shows the last published version until you press Update.</p> : null}
            {meta.id && meta.status !== "trash" ? <ConfirmButton className="btn btn-sm justify-self-start !px-0 text-danger" title="Move this article to trash?" body="It disappears from the website. You can restore it from the Trash list." label="Move to trash" action={async () => { if (await save("trash")) router.push("/admin/articles"); }}><Trash2 size={16} />Move to trash</ConfirmButton> : null}
          </section>
          <Box title="Section and byline">
            <L label="Category"><select className="field" value={d.category_id ?? ""} onChange={(e) => set({ category_id: e.target.value || null, subcategory_id: null })}><option value="">Choose a category</option>{top.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></L>
            {subs.length ? <L label="Subcategory"><select className="field" value={d.subcategory_id ?? ""} onChange={(e) => set({ subcategory_id: e.target.value || null })}><option value="">None</option>{subs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></L> : null}
            {editor ? <L label="Author"><select className="field" value={d.author_id ?? ""} onChange={(e) => set({ author_id: e.target.value || null })}><option value="">No byline</option>{authors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></L> : null}
            <L label="Tags" hint="Press Enter after each tag."><input className="field" list="all-tags" value={tag} onChange={(e) => (e.target.value.endsWith(",") ? addTag(e.target.value) : setTag(e.target.value))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(tag); } }} onBlur={() => tag && addTag(tag)} /></L><datalist id="all-tags">{allTags.map((t) => <option key={t} value={t} />)}</datalist>
            {tags.length ? <ul className="flex flex-wrap gap-2">{tags.map((t) => <li key={t} className="flex items-center gap-1 border border-line pl-2">{t}<button type="button" aria-label={`Remove tag ${t}`} className="p-1.5" onClick={() => { setTags(tags.filter((x) => x !== t)); touch(); }}><X size={14} /></button></li>)}</ul> : null}
          </Box>
          <Box title="Featured image">
            <ImageField label="Picture" value={d.featured_image as string | null} onChange={(u, m) => set({ featured_image: u || null, ...(m ? { image_alt: m.alt_text, image_caption: m.caption } : {}) })} />
            {d.featured_image ? <><L label="Alt text"><input className="field" maxLength={300} value={d.image_alt} onChange={(e) => set({ image_alt: e.target.value })} /></L><L label="Caption"><input className="field" maxLength={500} value={d.image_caption} onChange={(e) => set({ image_caption: e.target.value })} /></L></> : null}
          </Box>
          {editor ? <Box title="Placement"><Toggle label="Featured article" hint="Moves to the top stories." value={d.is_featured} onChange={(v) => set({ is_featured: v })} /><Toggle label="Breaking news" hint="Shows in the ticker for up to three days." value={d.is_breaking} onChange={(v) => set({ is_breaking: v })} /><Toggle label="Editor's pick" value={d.is_editors_pick} onChange={(v) => set({ is_editors_pick: v })} /></Box> : null}
          <Box title="Source" open={!!d.source_name}><L label="Source name"><input className="field" maxLength={200} value={d.source_name} onChange={(e) => set({ source_name: e.target.value })} /></L><L label="Source link"><input className="field" type="url" value={d.source_url} onChange={(e) => set({ source_url: e.target.value })} /></L></Box>
        </div>
      </fieldset>
      {rev ? <Dialog wide title={`Version from ${rev.when}`} onClose={() => setRev(null)}><h3 className="text-xl">{rev.title}</h3><p className="mt-2 text-muted">{rev.subtitle}</p><p className="mt-4 max-h-[45dvh] overflow-y-auto whitespace-pre-line">{docText(rev.content)}</p><button type="button" className="btn btn-primary mt-5" onClick={() => { load({ d: { title: rev.title, subtitle: rev.subtitle, excerpt: rev.excerpt, content: rev.content as any } }); setRev(null); toast("Older version loaded. Save or update to keep it."); }}>Use this version</button></Dialog> : null}
    </div>
  );
}
