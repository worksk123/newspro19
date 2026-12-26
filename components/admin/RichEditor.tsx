"use client";
import { Node, mergeAttributes } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TableKit } from "@tiptap/extension-table";
import Placeholder from "@tiptap/extension-placeholder";
import { useRef, useState } from "react";
import { Bold, FileUp, Image as Img, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, Strikethrough, Table2, Underline as U, Undo2, Video as Vid } from "lucide-react";
import type { Doc, Media } from "@/lib/types";
import { parseVideo, safeUrl } from "@/lib/format";
import { upload } from "@/lib/upload";
import { Dialog, L, useToast } from "./ui";
import { PickDialog } from "./media";

const web = (s: string | null) => (s && /^https?:\/\//.test(s) ? s : null);
const Figure = Node.create({
  name: "figure", group: "block", atom: true, draggable: true,
  addAttributes: () => ({ src: { default: null }, alt: { default: "" }, caption: { default: "" } }),
  parseHTML: () => [
    { tag: "figure", priority: 60, getAttrs: (e) => { const i = (e as HTMLElement).querySelector("img"), src = web(i?.getAttribute("src") ?? null); return src ? { src, alt: i!.alt, caption: (e as HTMLElement).querySelector("figcaption")?.textContent?.trim() ?? "" } : false; } },
    { tag: "img[src]", getAttrs: (e) => { const src = web((e as HTMLElement).getAttribute("src")); return src ? { src, alt: (e as HTMLImageElement).alt } : false; } },
  ],
  renderHTML: ({ HTMLAttributes: a }) => ["figure", {}, ["img", { src: a.src, alt: a.alt }], ["figcaption", {}, a.caption || ""]],
});
const Video = Node.create({
  name: "video", group: "block", atom: true, draggable: true, addAttributes: () => ({ src: { default: "" } }),
  parseHTML: () => [{ tag: "iframe[src]", getAttrs: (e) => { const s = (e as HTMLElement).getAttribute("src") ?? ""; return parseVideo(s) ? { src: s } : false; } }, { tag: "div[data-video]", getAttrs: (e) => ({ src: (e as HTMLElement).dataset.video }) }],
  renderHTML: ({ HTMLAttributes: a }) => { const v = parseVideo(a.src ?? ""); return ["div", mergeAttributes({ class: "video", "data-video": a.src }), v ? ["iframe", { src: v.provider === "youtube" ? `https://www.youtube-nocookie.com/embed/${v.id}` : `https://player.vimeo.com/video/${v.id}`, allowfullscreen: "true" }] : ["span", {}, "Video"]]; },
});

/** Adds a picture or video after the selection, never over it, and leaves the cursor on a new line below. */
function insertBlock(ed: Editor, node: object) {
  const at = ed.state.selection.to;
  ed.chain().insertContentAt(at, [node, { type: "paragraph" }]).focus().run();
}
function B({ on, label, act, children, off }: { on?: boolean; label: string; act: () => void; children: React.ReactNode; off?: boolean }) {
  return <button type="button" title={label} aria-label={label} aria-pressed={on} disabled={off} onMouseDown={(e) => e.preventDefault()} onClick={act} className={`grid h-9 min-w-9 place-items-center rounded px-2 font-semibold disabled:opacity-35 ${on ? "bg-primary text-on-primary" : "hover:bg-surface"}`}>{children}</button>;
}
function Bar({ ed, onDocx }: { ed: Editor; onDocx?: (f: File) => void }) {
  const [ask, setAsk] = useState<"" | "link" | "video" | "image" | "figure">(""), [v, setV] = useState(""), [v2, setV2] = useState(""), file = useRef<HTMLInputElement>(null), toast = useToast();
  const s = useEditorState({ editor: ed, selector: ({ editor: e }) => ({ h: [1, 2, 3].map((l) => e.isActive("heading", { level: l })), p: e.isActive("paragraph"), b: e.isActive("bold"), i: e.isActive("italic"), u: e.isActive("underline"), s: e.isActive("strike"), ul: e.isActive("bulletList"), ol: e.isActive("orderedList"), q: e.isActive("blockquote"), a: e.isActive("link"), t: e.isActive("table"), f: e.isActive("figure"), undo: e.can().undo(), redo: e.can().redo() }) });
  const c = () => ed.chain().focus(), put = (node: object) => insertBlock(ed, node);
  return (
    <div className="sticky top-16 z-20 flex flex-wrap items-center gap-0.5 rounded-t-md border-b border-line bg-raised p-2" role="toolbar" aria-label="Formatting">
      {[1, 2, 3].map((l) => <B key={l} on={s.h[l - 1]} label={`Heading ${l}`} act={() => c().toggleHeading({ level: l as 1 }).run()}>H{l}</B>)}<B on={s.p} label="Paragraph" act={() => c().setParagraph().run()}>P</B>
      <i className="mx-1 h-6 w-px bg-line" /><B on={s.b} label="Bold" act={() => c().toggleBold().run()}><Bold size={17} /></B><B on={s.i} label="Italic" act={() => c().toggleItalic().run()}><Italic size={17} /></B><B on={s.u} label="Underline" act={() => c().toggleUnderline().run()}><U size={17} /></B><B on={s.s} label="Strikethrough" act={() => c().toggleStrike().run()}><Strikethrough size={17} /></B>
      <i className="mx-1 h-6 w-px bg-line" /><B on={s.ul} label="Bullet list" act={() => c().toggleBulletList().run()}><List size={18} /></B><B on={s.ol} label="Numbered list" act={() => c().toggleOrderedList().run()}><ListOrdered size={18} /></B><B on={s.q} label="Quote" act={() => c().toggleBlockquote().run()}><Quote size={17} /></B><B label="Divider" act={() => c().setHorizontalRule().run()}><Minus size={18} /></B>
      <i className="mx-1 h-6 w-px bg-line" /><B on={s.a} label="Link" act={() => { setV(ed.getAttributes("link").href ?? ""); setAsk("link"); }}><Link2 size={18} /></B><B label="Insert image" act={() => setAsk("image")}><Img size={18} /></B><B label="Embed video" act={() => { setV(""); setAsk("video"); }}><Vid size={18} /></B><B on={s.t} label="Insert table" act={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table2 size={18} /></B>
      <i className="mx-1 h-6 w-px bg-line" /><B label="Undo" off={!s.undo} act={() => c().undo().run()}><Undo2 size={18} /></B><B label="Redo" off={!s.redo} act={() => c().redo().run()}><Redo2 size={18} /></B>
      {onDocx ? <><button type="button" className="btn btn-line btn-sm ml-auto" onClick={() => file.current?.click()}><FileUp size={17} />Import Word file</button><input ref={file} data-testid="docx-file" type="file" hidden accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onDocx(f); }} /></> : null}
      {s.t ? <div className="flex w-full flex-wrap gap-1 border-t border-line pt-2">{([["Add row", () => c().addRowAfter().run()], ["Add column", () => c().addColumnAfter().run()], ["Delete row", () => c().deleteRow().run()], ["Delete column", () => c().deleteColumn().run()], ["Header row", () => c().toggleHeaderRow().run()], ["Delete table", () => c().deleteTable().run()]] as [string, () => void][]).map(([l, f]) => <button key={l} type="button" className="btn btn-line btn-sm" onClick={f}>{l}</button>)}</div> : null}
      {s.f ? <div className="flex w-full gap-1 border-t border-line pt-2"><button type="button" className="btn btn-line btn-sm" onClick={() => { const a = ed.getAttributes("figure"); setV(a.caption); setV2(a.alt); setAsk("figure"); }}>Caption and alt text</button><button type="button" className="btn btn-line btn-sm" onClick={() => c().deleteSelection().run()}>Remove image</button></div> : null}
      {ask === "image" ? <PickDialog onClose={() => setAsk("")} onPick={(m: Media) => put({ type: "figure", attrs: { src: m.url, alt: m.alt_text, caption: m.caption } })} /> : null}
      {ask === "link" || ask === "video" || ask === "figure" ? <Dialog title={ask === "link" ? "Link" : ask === "video" ? "Embed a video" : "Image details"} onClose={() => setAsk("")}><form className="grid gap-4" onSubmit={(e) => {
        e.preventDefault(); e.stopPropagation(); const x = v.trim();
        if (ask === "figure") c().updateAttributes("figure", { caption: x, alt: v2.trim() }).run();
        else if (ask === "video") { if (!parseVideo(x)) return toast("Paste a YouTube or Vimeo link.", true); put({ type: "video", attrs: { src: x } }); }
        else if (!x) c().extendMarkRange("link").unsetLink().run();
        else { const h = safeUrl(x) ?? safeUrl("https://" + x); if (!h) return toast("That link is not valid.", true); if (ed.state.selection.empty && !s.a) c().insertContent({ type: "text", text: x, marks: [{ type: "link", attrs: { href: h } }] }).run(); else c().extendMarkRange("link").setLink({ href: h }).run(); }
        setAsk("");
      }}><L label={ask === "figure" ? "Caption" : ask === "video" ? "YouTube or Vimeo link" : "Address"} hint={ask === "link" ? "Leave empty to remove the link. Use /news/… for a story on this website." : undefined}><input autoFocus className="field" value={v} onChange={(e) => setV(e.target.value)} /></L>{ask === "figure" ? <L label="Alt text"><input className="field" value={v2} onChange={(e) => setV2(e.target.value)} /></L> : null}<button className="btn btn-primary justify-self-end">Apply</button></form></Dialog> : null}
    </div>
  );
}
export type EditorHandle = { set: (d: Doc) => void };
export function RichEditor({ value, onChange, handle, onTitle }: { value: Doc; onChange: (d: Doc) => void; handle?: React.RefObject<EditorHandle | null>; onTitle?: (t: string) => void }) {
  const toast = useToast(), [incoming, setIncoming] = useState<{ html: string; title: string; name: string; notes: number } | null>(null), [busy, setBusy] = useState("");
  const ed = useEditor({
    immediatelyRender: false, content: value as any,
    extensions: [StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false, autolink: true, protocols: ["mailto", "tel"] } }), TableKit.configure({ table: { resizable: false } }), Figure, Video, Placeholder.configure({ placeholder: "Write the story, paste it here, or import a Word file." })],
    editorProps: {
      attributes: { class: "tiptap prose p-5 sm:p-8", "aria-label": "Article text" },
      handlePaste: (_, e) => { const f = [...(e.clipboardData?.files ?? [])].filter((x) => x.type.startsWith("image/")); if (!f.length || e.clipboardData?.getData("text/html")) return false; addFiles(f); return true; },
      handleDrop: (_, e) => { const f = [...((e as DragEvent).dataTransfer?.files ?? [])].filter((x) => x.type.startsWith("image/")); if (!f.length) return false; e.preventDefault(); addFiles(f); return true; },
    },
    // Plain copies: the editor's attribute objects have no prototype and would be dropped when sent to the server.
    onUpdate: ({ editor }) => onChange(JSON.parse(JSON.stringify(editor.getJSON())) as Doc),
  });
  if (handle) handle.current = { set: (d) => { ed?.commands.setContent(d as any, { emitUpdate: true }); } };
  async function addFiles(files: File[]) { for (const f of files) { setBusy("Uploading image…"); const r = await upload<Media>(f); if (r.ok) { if (ed) insertBlock(ed, { type: "figure", attrs: { src: r.data!.url, alt: "", caption: "" } }); } else toast(r.error, true); } setBusy(""); }
  async function docx(f: File) {
    if (!/\.docx$/i.test(f.name)) return toast(/\.doc$/i.test(f.name) ? "This is an old .doc file. Open it in Word, save it as .docx and try again." : "Choose a Word file that ends in .docx.", true);
    if (f.size > 15 * 1024 * 1024) return toast("The Word file is larger than 15 MB. Remove some pictures and try again.", true);
    const buf = await f.arrayBuffer(), head = new Uint8Array(buf.slice(0, 4));
    if (head[0] !== 0x50 || head[1] !== 0x4b) return toast("This file is not a real Word document. Save it again from Word.", true);
    setBusy("Reading the Word file…");
    try {
      const mod: any = await import("mammoth/mammoth.browser.js" as any), mammoth = mod.default ?? mod; let failed = 0;
      const r = await mammoth.convertToHtml({ arrayBuffer: buf }, { styleMap: ["p[style-name='Title'] => h1.title:fresh", "p[style-name='Subtitle'] => h2:fresh", "p[style-name='Quote'] => blockquote > p:fresh", "p[style-name='Intense Quote'] => blockquote > p:fresh", "u => u"], convertImage: mammoth.images.imgElement(async (im: any) => {
        const b = await im.readAsArrayBuffer(), up = await upload<Media>(new File([b], f.name.replace(/\.docx$/i, "") + "-image." + (im.contentType.split("/")[1] ?? "png"), { type: im.contentType }), { alt: im.altText ?? "" });
        if (up.ok) return { src: up.data!.url }; failed++; return { src: "" };
      }) });
      const d = new DOMParser().parseFromString(r.value, "text/html"), t = d.querySelector("h1.title"), title = t?.textContent?.trim() ?? ""; t?.remove();
      if (!d.body.textContent?.trim() && !title && !d.querySelector("img")) toast("This Word file has no text to import.", true);
      else setIncoming({ html: d.body.innerHTML, title, name: f.name, notes: failed });
    } catch { toast("This Word file is damaged or protected with a password. Save a new copy and try again.", true); }
    setBusy("");
  }
  const place = (replace: boolean) => { if (!ed || !incoming) return; replace ? ed.commands.setContent(incoming.html, { emitUpdate: true }) : ed.chain().focus("end").insertContent(incoming.html).run(); if (incoming.title) onTitle?.(incoming.title); toast("Imported. Check the text before you publish."); setIncoming(null); };
  return (
    <div className="rounded-md border border-line bg-raised">{ed ? <Bar ed={ed} onDocx={docx} /> : null}{busy ? <p role="status" className="border-b border-line bg-surface px-5 py-2">{busy}</p> : null}<EditorContent editor={ed} />
      {incoming ? <Dialog wide title={`Import ${incoming.name}`} onClose={() => setIncoming(null)}>{incoming.title ? <h3 className="mb-3 text-xl">{incoming.title}</h3> : null}{incoming.notes ? <p className="mb-3 border-l-4 border-danger pl-3">{incoming.notes} image(s) could not be imported.</p> : null}<iframe title="Imported text" sandbox="" className="h-[45dvh] w-full border border-line bg-white" srcDoc={`<style>body{font:16px/1.6 sans-serif;padding:1rem}img{max-width:100%}td,th{border:1px solid #ccc;padding:4px 8px}</style>${incoming.html}`} /><div className="mt-5 flex flex-wrap justify-end gap-3">{ed && !ed.isEmpty ? <button type="button" className="btn btn-line" onClick={() => place(false)}>Add to the end</button> : null}<button type="button" className="btn btn-primary" onClick={() => place(true)}>{ed && !ed.isEmpty ? "Replace the text" : "Use this text"}</button></div></Dialog> : null}
    </div>
  );
}
