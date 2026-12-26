"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cloneElement, createContext, isValidElement, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { Bell, ChevronDown, ChevronUp, ExternalLink, FileText, FolderTree, Gauge, History, Home, Images, LayoutTemplate, LineChart, ListTree, LogOut, Mail, Menu, Palette, PanelBottom, PanelLeftClose, PanelLeftOpen, PanelTop, PenSquare, Plus, Search, Settings, Shield, Tags, UserRound, Users, X } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { markRead } from "@/app/admin/actions";
import type { Result, Role } from "@/lib/types";
import { ThemeToggle } from "@/components/site/client";

type Say = (m: string, bad?: boolean) => void;
const Toasts = createContext<Say>(() => {});
export const useToast = () => useContext(Toasts);
/** Runs a change, reports the outcome, and refreshes the page's data when it worked. */
export function useRun() {
  const toast = useToast(), router = useRouter(), [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(p: Promise<Result<T>>, done?: string) => {
    setBusy(true);
    let r: Result<T>; try { r = await p; } catch { r = { ok: false, error: "Could not reach the server. Check your connection and try again." }; }
    setBusy(false);
    if (r.ok) { if (done) toast(done); router.refresh(); } else toast(r.error, true);
    return r;
  }, [toast, router]);
  return { run, busy };
}
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onMouseDown={(e) => { if (e.target === ref.current) ref.current.close(); }} className={`m-auto max-h-[92dvh] w-[calc(100vw-1.5rem)] overflow-hidden rounded-md bg-raised text-ink backdrop:bg-black/55 ${wide ? "max-w-5xl" : "max-w-xl"}`}>
      <div className="flex max-h-[92dvh] flex-col"><div className="flex items-center justify-between border-b border-line py-2 pl-5 pr-2"><h2 className="font-body text-[1.12rem] font-bold">{title}</h2><button type="button" aria-label="Close" onClick={() => ref.current?.close()} className="grid size-11 place-items-center"><X size={20} /></button></div><div className="overflow-y-auto p-5">{children}</div></div>
    </dialog>
  );
}
export function ConfirmButton({ children, title, body, action, label, className = "btn btn-line btn-sm" }: { children: React.ReactNode; title: string; body: string; action: () => Promise<unknown>; label: string; className?: string }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  return <><button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>{open ? <Dialog title={title} onClose={() => setOpen(false)}><p>{body}</p><div className="mt-6 flex justify-end gap-3"><button type="button" className="btn btn-line" onClick={() => setOpen(false)}>Cancel</button><button type="button" disabled={busy} className="btn btn-danger" onClick={async () => { setBusy(true); await action(); setBusy(false); setOpen(false); }}>{label}</button></div></Dialog> : null}</>;
}
/** A labelled control. The hint is linked as a description, so screen readers read the label first. */
export function L({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  const id = useId(), el = isValidElement<any>(children) && ["input", "select", "textarea"].includes(children.type as string) ? children : null, note = hint ? <span id={id + "h"} className="text-[.88rem] font-normal text-muted">{hint}</span> : null;
  if (!el) return <label className="grid content-start gap-1 text-[.95rem] font-semibold">{label}<span className="contents font-normal">{children}</span>{note}</label>;
  return <div className="grid content-start gap-1 text-[.95rem]"><label htmlFor={id} className="font-semibold">{label}</label>{cloneElement<any>(el, { id, "aria-describedby": hint ? id + "h" : undefined })}{note}</div>;
}
export const Toggle = ({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex cursor-pointer items-start justify-between gap-4 py-1.5"><span className="text-[.95rem] font-semibold">{label}{hint ? <span className="block text-[.88rem] font-normal text-muted">{hint}</span> : null}</span>
    <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} className="relative mt-0.5 h-6 w-11 shrink-0 appearance-none rounded-full bg-muted/45 transition-colors before:absolute before:left-0.5 before:top-0.5 before:size-5 before:rounded-full before:bg-white before:transition-transform checked:bg-primary checked:before:translate-x-5" /></label>
);
export const Move = ({ up, down, onMove }: { up: boolean; down: boolean; onMove: (d: -1 | 1) => void }) => <span className="flex shrink-0 flex-col"><button type="button" aria-label="Move up" disabled={!up} onClick={() => onMove(-1)} className="px-1 text-muted enabled:hover:text-link disabled:opacity-25"><ChevronUp size={19} /></button><button type="button" aria-label="Move down" disabled={!down} onClick={() => onMove(1)} className="px-1 text-muted enabled:hover:text-link disabled:opacity-25"><ChevronDown size={19} /></button></span>;
export const swap = <T,>(a: T[], i: number, d: number) => { const b = [...a]; [b[i], b[i + d]] = [b[i + d], b[i]]; return b; };

const menu: { group: string; items: [string, string, any, Role][] }[] = [
  { group: "Dashboard", items: [["Overview", "/admin", Gauge, "author"], ["Analytics", "/admin/analytics", LineChart, "author"]] },
  { group: "Content", items: [["All Articles", "/admin/articles", FileText, "author"], ["Add New Article", "/admin/articles/new", PenSquare, "author"], ["Categories", "/admin/categories", FolderTree, "editor"], ["Tags", "/admin/tags", Tags, "editor"], ["Media Library", "/admin/media", Images, "author"], ["Authors", "/admin/authors", UserRound, "editor"]] },
  { group: "Users", items: [["All Users", "/admin/users", Users, "super_admin"], ["User Roles", "/admin/roles", Shield, "super_admin"], ["Newsletter", "/admin/newsletter", Mail, "super_admin"]] },
  { group: "Website", items: [["Homepage Builder", "/admin/homepage", LayoutTemplate, "editor"], ["Navigation Menus", "/admin/navigation", ListTree, "super_admin"], ["Pages", "/admin/pages", FileText, "editor"], ["Header Settings", "/admin/header", PanelTop, "super_admin"], ["Footer Settings", "/admin/footer", PanelBottom, "super_admin"], ["Theme & Branding", "/admin/theme", Palette, "super_admin"]] },
  { group: "System", items: [["General Settings", "/admin/settings", Settings, "super_admin"], ["SEO Settings", "/admin/seo", Search, "super_admin"], ["Notifications", "/admin/notifications", Bell, "author"], ["Activity Logs", "/admin/activity", History, "editor"], ["Admin Profile", "/admin/profile", UserRound, "author"]] },
];
const rank = { author: 1, editor: 2, super_admin: 3 };
export type Notice = { id: string; title: string; body: string; link: string; read_at: string | null; when: string };

export function Shell({ me, siteName, notices, unread, children }: { me: { name: string; email: string; role: Role; avatar: string | null }; siteName: string; notices: Notice[]; unread: number; children: React.ReactNode }) {
  const path = usePathname(), [open, setOpen] = useState(false), [slim, setSlim] = useState(false), [pop, setPop] = useState<"" | "bell" | "me">(""), [toasts, setToasts] = useState<{ id: number; m: string; bad?: boolean }[]>([]), bar = useRef<HTMLDivElement>(null), n = useRef(0);
  const toast = useCallback<Say>((m, bad) => { const id = ++n.current; setToasts((t) => [...t.slice(-2), { id, m, bad }]); setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), bad ? 8000 : 4000); }, []);
  const { run } = { run: useRouter() };
  useEffect(() => { try { setSlim(localStorage.getItem("np-slim") === "1"); } catch {} }, []);
  useEffect(() => { setOpen(false); setPop(""); }, [path]);
  useEffect(() => { const f = (e: MouseEvent) => { if (!bar.current?.contains(e.target as Node)) setPop(""); }; const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setPop(""); setOpen(false); } }; addEventListener("mousedown", f); addEventListener("keydown", k); return () => { removeEventListener("mousedown", f); removeEventListener("keydown", k); }; }, []);
  const all = menu.flatMap((g) => g.items.map((i) => i[1])), active = all.filter((h) => path === h || path.startsWith(h + "/")).sort((a, b) => b.length - a.length)[0];
  return (
    <Toasts.Provider value={toast}>
      <div className="desk min-h-dvh bg-surface text-[.95rem]">
        {open ? <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setOpen(false)} /> : null}
        <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-secondary text-on-secondary transition-transform max-lg:data-[open=false]:-translate-x-full max-lg:data-[open=false]:invisible ${slim ? "lg:w-[4.25rem]" : ""}`} data-open={open}>
          <div className="flex h-16 shrink-0 items-center justify-between px-4"><Link href="/admin" className={`truncate font-head text-[1.25rem] font-extrabold ${slim ? "lg:hidden" : ""}`}>{siteName}</Link><button aria-label="Close menu" className="grid size-10 place-items-center lg:hidden" onClick={() => setOpen(false)}><X /></button>
            <button aria-label={slim ? "Widen sidebar" : "Narrow sidebar"} className="grid size-9 place-items-center max-lg:hidden" onClick={() => { setSlim(!slim); try { localStorage.setItem("np-slim", slim ? "0" : "1"); } catch {} }}>{slim ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}</button></div>
          <nav aria-label="Newsroom" className="flex-1 overflow-y-auto px-2.5 pb-6 [scrollbar-width:thin]">
            {menu.map((g) => { const items = g.items.filter((i) => rank[me.role] >= rank[i[3]]); return items.length ? <div key={g.group} className="mt-4 first:mt-1"><h2 className={`px-2.5 pb-1 font-body text-[.85rem] font-semibold opacity-65 ${slim ? "lg:sr-only" : ""}`}>{g.group}</h2><ul>{items.map(([l, h, I]) => <li key={h}><Link href={h} title={slim ? l : undefined} aria-current={active === h ? "page" : undefined} className={`flex items-center gap-3 rounded px-2.5 py-2 ${active === h ? "bg-accent font-semibold text-on-accent" : "hover:bg-white/10"}`}><I size={18} className="shrink-0" /><span className={slim ? "lg:sr-only" : ""}>{l}</span></Link></li>)}</ul></div> : null; })}
          </nav>
        </aside>
        <div className={slim ? "lg:pl-[4.25rem]" : "lg:pl-64"}>
          <div ref={bar} className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-raised px-3 sm:px-6">
            <button aria-label="Open menu" className="grid size-11 place-items-center lg:hidden" onClick={() => setOpen(true)}><Menu /></button>
            <form action="/admin/articles" className="relative max-w-md flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input name="q" type="search" aria-label="Search articles" placeholder="Search articles" className="field !min-h-10 !pl-9" /></form>
            <div className="ml-auto flex items-center">
              <Link href="/" target="_blank" className="btn btn-sm max-md:hidden"><ExternalLink size={16} />View website</Link><ThemeToggle />
              <button aria-label={`Notifications, ${unread} unread`} aria-expanded={pop === "bell"} className="relative grid size-10 place-items-center" onClick={() => setPop(pop === "bell" ? "" : "bell")}><Bell size={20} />{unread ? <span className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-danger px-1 text-center text-[.75rem] font-bold leading-5 text-white dark:text-black">{unread > 9 ? "9+" : unread}</span> : null}</button>
              <button aria-label="Your profile menu" aria-expanded={pop === "me"} className="ml-1 grid size-10 place-items-center" onClick={() => setPop(pop === "me" ? "" : "me")}>{me.avatar ? <img src={me.avatar} alt="" className="size-9 rounded-full object-cover" /> : <span className="grid size-9 place-items-center rounded-full bg-primary font-bold text-on-primary">{me.name[0]?.toUpperCase()}</span>}</button>
            </div>
            {pop === "bell" ? <div className="absolute right-3 top-full mt-1 w-[min(23rem,calc(100vw-1.5rem))] border border-line bg-raised shadow-lg"><div className="flex items-center justify-between border-b border-line px-4 py-2.5"><strong>Notifications</strong>{unread ? <button className="text-link hover:underline" onClick={async () => { await markRead(); run.refresh(); }}>Mark all read</button> : null}</div>{notices.length ? <ul className="max-h-96 overflow-y-auto">{notices.map((x) => <li key={x.id} className="border-b border-line last:border-0"><Link href={x.link || "/admin/notifications"} className={`block px-4 py-3 hover:bg-surface ${x.read_at ? "" : "border-l-4 border-accent"}`}><span className="font-semibold">{x.title}</span><span className="block text-muted">{x.body}</span><span className="text-[.85rem] text-muted">{x.when}</span></Link></li>)}</ul> : <p className="p-4 text-muted">Nothing new.</p>}</div> : null}
            {pop === "me" ? <div className="absolute right-3 top-full mt-1 w-64 border border-line bg-raised shadow-lg"><div className="border-b border-line px-4 py-3"><strong className="block truncate">{me.name}</strong><span className="block truncate text-muted">{me.email}</span></div><Link href="/admin/profile" className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface"><UserRound size={17} />Admin profile</Link><Link href="/" className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface"><Home size={17} />View website</Link><form action={logout}><input type="hidden" name="area" value="admin" /><button className="flex w-full items-center gap-3 border-t border-line px-4 py-2.5 hover:bg-surface"><LogOut size={17} />Sign out</button></form></div> : null}
          </div>
          <main id="main" className="mx-auto max-w-[88rem] p-4 pb-24 sm:p-6">{children}</main>
        </div>
        <div aria-live="polite" className="fixed bottom-4 right-4 z-[60] grid w-[min(25rem,calc(100vw-2rem))] gap-2">{toasts.map((t) => <div key={t.id} role={t.bad ? "alert" : "status"} className={`rounded border-l-4 bg-raised p-4 shadow-xl ${t.bad ? "border-danger" : "border-[#1B7F4B]"}`}>{t.m}</div>)}</div>
      </div>
    </Toasts.Provider>
  );
}
export const PageHead = ({ title, note, children }: { title: string; note?: string; children?: React.ReactNode }) => <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-[1.7rem] font-extrabold">{title}</h1>{note ? <p className="text-muted">{note}</p> : null}</div>{children ? <div className="flex flex-wrap gap-2">{children}</div> : null}</div>;
export const AddLink = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="btn btn-primary"><Plus size={18} />{children}</Link>;
