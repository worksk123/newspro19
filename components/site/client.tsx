"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Bookmark, Check, Link2, Menu, Moon, Search, Share2, Sun, X } from "lucide-react";
import type { Category, NavItem } from "@/lib/types";
import { readerState, toggleBookmark } from "@/app/actions/reader";

export function ThemeToggle({ className = "" }: { className?: string }) {
  return (
    <button type="button" aria-label="Switch between light and dark" className={`grid size-10 place-items-center ${className}`} onClick={() => {
      const d = document.documentElement, t = d.dataset.theme === "dark" ? "light" : "dark"; d.dataset.theme = t;
      try { localStorage.setItem("theme", t); } catch {}
    }}><Moon size={19} className="dark:hidden" /><Sun size={19} className="hidden dark:block" /></button>
  );
}
export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  let path = usePathname(); try { path = decodeURIComponent(path); } catch {}
  return <Link href={href} aria-current={path === href ? "page" : undefined} className="navlink">{children}</Link>;
}
const cookie = (n: string) => typeof document === "undefined" ? "" : decodeURIComponent(document.cookie.split("; ").find((c) => c.startsWith(n + "="))?.split("=")[1] ?? "");
export function AccountLink({ className = "" }: { className?: string }) {
  const [name, setName] = useState("");
  useEffect(() => setName(cookie("np_name")), []);
  return <Link href={name ? "/account" : "/login"} className={className}>{name ? name.split(" ")[0] : "Sign in"}</Link>;
}
export function Ticker({ items, label }: { items: { title: string; slug: string }[]; label: string }) {
  const [i, setI] = useState(0), [hold, setHold] = useState(false);
  useEffect(() => { if (hold || items.length < 2) return; const t = setInterval(() => setI((x) => (x + 1) % items.length), 5000); return () => clearInterval(t); }, [hold, items.length]);
  const a = items[i];
  return (
    <div className="border-b border-line bg-surface" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <div className="wrap flex items-stretch gap-4 !pl-0 sm:!pl-5">
        <strong className="flex shrink-0 items-center bg-accent px-4 py-2 text-on-accent">{label}</strong>
        <Link key={a.slug} href={`/news/${a.slug}`} className="ticker-item min-w-0 flex-1 self-center truncate py-2 font-semibold"><span className="hl">{a.title}</span></Link>
        {items.length > 1 ? <span className="self-center text-[.88rem] tabular-nums text-muted max-sm:hidden">{i + 1} of {items.length}</span> : null}
      </div>
    </div>
  );
}
type Suggestion = { kind: string; label: string; href: string };
export function SearchBox({ autoFocus, initial = "", onDone }: { autoFocus?: boolean; initial?: string; onDone?: () => void }) {
  const router = useRouter(), [q, setQ] = useState(initial), [list, setList] = useState<Suggestion[]>([]), [recent, setRecent] = useState<string[]>([]), [open, setOpen] = useState(false), [at, setAt] = useState(-1);
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => { try { setRecent(JSON.parse(localStorage.getItem("recent-searches") ?? "[]")); } catch {} }, []);
  useEffect(() => {
    if (q.trim().length < 2) { setList([]); return; }
    const c = new AbortController(), t = setTimeout(() => fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal: c.signal }).then((r) => r.json()).then((d: Suggestion[]) => { setList(d); setAt(-1); }).catch(() => {}), 180);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  useEffect(() => { const f = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f); }, []);
  const go = (href: string) => { setOpen(false); onDone?.(); router.push(href); };
  const run = (s: string) => {
    const v = s.trim(); if (!v) return;
    const next = [v, ...recent.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, 6); setRecent(next);
    try { localStorage.setItem("recent-searches", JSON.stringify(next)); } catch {}
    setQ(v); go(`/search?q=${encodeURIComponent(v)}`);
  };
  const rows: Suggestion[] = q.trim().length < 2 ? recent.map((r) => ({ kind: "recent", label: r, href: "" })) : list;
  return (
    <form ref={box} role="search" action="/search" className="relative w-full" onSubmit={(e) => { e.preventDefault(); const r = rows[at]; if (open && r) r.href ? go(r.href) : run(r.label); else run(q); }}>
      <input name="q" type="search" autoFocus={autoFocus} autoComplete="off" aria-label="Search the news" placeholder="Search headlines, topics and tags" value={q} className="field pr-12" onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setAt((x) => Math.min(x + 1, rows.length - 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setAt((x) => Math.max(x - 1, -1)); } else if (e.key === "Escape") setOpen(false); }} />
      <button aria-label="Search" className="absolute inset-y-0 right-0 grid w-12 place-items-center text-link"><Search size={20} /></button>
      {open && rows.length ? (
        <ul className="absolute inset-x-0 top-full z-50 mt-1 max-h-96 overflow-auto border border-line bg-raised py-1 text-ink shadow-lg">
          {rows[0].kind === "recent" ? <li className="flex justify-between px-3 py-1.5 text-[.88rem] text-muted">Recent searches <button type="button" className="text-link hover:underline" onClick={() => { setRecent([]); try { localStorage.removeItem("recent-searches"); } catch {} }}>Clear</button></li> : null}
          {rows.map((r, i) => <li key={r.kind + r.label + r.href}><button type="button" onClick={() => (r.href ? go(r.href) : run(r.label))} className={`flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left hover:bg-surface ${i === at ? "bg-surface" : ""}`}><span className="line-clamp-2">{r.label}</span>{r.kind === "category" || r.kind === "tag" ? <span className="shrink-0 text-[.85rem] text-muted">{r.kind === "tag" ? "Tag" : "Section"}</span> : null}</button></li>)}
        </ul>
      ) : null}
    </form>
  );
}
export function HeaderTools({ nav, categories, name }: { nav: NavItem[]; categories: Category[]; name: string }) {
  const [menu, setMenu] = useState(false), [search, setSearch] = useState(false), panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    document.body.style.overflow = menu ? "hidden" : "";
    if (menu) panel.current?.querySelector<HTMLElement>("button")?.focus();
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); setSearch(false); } };
    addEventListener("keydown", f); return () => { removeEventListener("keydown", f); document.body.style.overflow = ""; };
  }, [menu]);
  const top = categories.filter((c) => !c.parent_id);
  return (
    <>
      <button type="button" aria-label={search ? "Close search" : "Open search"} aria-expanded={search} onClick={() => setSearch(!search)} className="grid size-11 place-items-center">{search ? <X size={22} /> : <Search size={22} />}</button>
      <button type="button" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)} className="grid size-11 place-items-center lg:hidden"><Menu size={24} /></button>
      {search ? <div className="absolute inset-x-0 top-full z-40 border-y border-line bg-bg py-4 shadow-lg"><div className="wrap max-w-3xl!"><SearchBox autoFocus onDone={() => setSearch(false)} /></div></div> : null}
      {menu ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMenu(false)} />
          <div ref={panel} className="absolute inset-y-0 right-0 flex w-[min(22rem,88vw)] flex-col overflow-y-auto bg-bg text-ink">
            <div className="flex items-center justify-between border-b border-line py-2 pl-5 pr-2"><strong className="font-head text-lg">{name}</strong><button aria-label="Close menu" onClick={() => setMenu(false)} className="grid size-11 place-items-center"><X /></button></div>
            <div className="p-5"><SearchBox onDone={() => setMenu(false)} /></div>
            <nav className="px-5 pb-8" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setMenu(false); }}>
              {nav.length ? <ul className="border-b border-line pb-4">{nav.map((n) => <li key={n.id}><Link href={n.href} className="block py-2 font-head text-[1.12rem] font-bold">{n.label}</Link></li>)}</ul> : null}
              <h2 className="pt-4 text-[.95rem] font-semibold text-muted">All sections</h2>
              <ul className="grid grid-cols-2 gap-x-4">{top.map((c) => <li key={c.id}><Link href={`/category/${c.slug}`} className="block py-2">{c.name}</Link></li>)}</ul>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-4"><AccountLink className="btn btn-primary" /><ThemeToggle /></div>
            </nav>
          </div>
        </div>
      ) : null}
    </>
  );
}
export function ViewBeacon({ id, url, apiKey }: { id: string; url: string; apiKey: string }) {
  useEffect(() => {
    const t = setTimeout(() => {
      let c = ""; try { c = localStorage.getItem("np-visit") ?? ""; if (!c) localStorage.setItem("np-visit", (c = crypto.randomUUID())); } catch {}
      fetch(`${url}/rest/v1/rpc/record_view`, { method: "POST", keepalive: true, headers: { apikey: apiKey, "content-type": "application/json" }, body: JSON.stringify({ p_article: id, p_client: c }) }).catch(() => {});
    }, 2500);
    return () => clearTimeout(t);
  }, [id, url, apiKey]);
  return null;
}
export function ArticleTools({ id, title, url }: { id: string; title: string; url: string }) {
  const [saved, setSaved] = useState<boolean | null>(null), [more, setMore] = useState(false), box = useRef<HTMLDivElement>(null), [copied, setCopied] = useState(false), [busy, start] = useTransition(), router = useRouter();
  useEffect(() => { if (cookie("np_name")) readerState(id).then((r) => setSaved(r.saved)).catch(() => {}); }, [id]);
  useEffect(() => { if (!more) return; const f = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setMore(false); }; addEventListener("mousedown", f); addEventListener("keydown", f); return () => { removeEventListener("mousedown", f); removeEventListener("keydown", f); }; }, [more]);
  const t = encodeURIComponent(title), u = encodeURIComponent(url);
  const links = [["WhatsApp", `https://wa.me/?text=${t}%20${u}`], ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`], ["X", `https://twitter.com/intent/tweet?text=${t}&url=${u}`], ["Telegram", `https://t.me/share/url?url=${u}&text=${t}`], ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`], ["Email", `mailto:?subject=${t}&body=${u}`]];
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy} aria-pressed={!!saved} className="btn btn-line btn-sm" onClick={() => start(async () => { const r = await toggleBookmark(id, !saved); if (r.ok) setSaved(!saved); else router.push(`/login?next=${encodeURIComponent(location.pathname)}`); })}><Bookmark size={17} fill={saved ? "currentColor" : "none"} />{saved ? "Saved" : "Save"}</button>
      <a href={links[0][1]} target="_blank" rel="noopener noreferrer" className="btn btn-line btn-sm">WhatsApp</a>
      <div ref={box} className="relative"><button type="button" aria-expanded={more} className="btn btn-line btn-sm" onClick={() => setMore(!more)}><Share2 size={17} />Share</button>
        {more ? <ul className="absolute left-0 top-full z-30 mt-1 w-44 border border-line bg-raised py-1 shadow-lg lg:left-auto lg:right-0">{links.slice(1).map(([n, h]) => <li key={n}><a href={h} target="_blank" rel="noopener noreferrer" onClick={() => setMore(false)} className="block px-4 py-2 hover:bg-surface">{n}</a></li>)}</ul> : null}</div>
      <button type="button" className="btn btn-line btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { prompt("Copy this link", url); } }}>{copied ? <Check size={17} /> : <Link2 size={17} />}{copied ? "Copied" : "Copy link"}</button>
    </div>
  );
}
export function NewsletterForm({ url, apiKey }: { url: string; apiKey: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [busy, setBusy] = useState(false);
  return (
    <form className="w-full" onSubmit={async (e) => {
      e.preventDefault(); const f = e.currentTarget, email = String(new FormData(f).get("email")); setBusy(true);
      try {
        const r = await fetch(`${url}/rest/v1/rpc/subscribe_newsletter`, { method: "POST", headers: { apikey: apiKey, "content-type": "application/json" }, body: JSON.stringify({ p_email: email }) }), v = await r.json();
        setMsg(v === "ok" ? { ok: true, t: `${email} is on the list.` } : { ok: false, t: v === "limited" ? "Too many tries from this connection. Wait an hour and try again." : "Check the email address and try again." });
        if (v === "ok") f.reset();
      } catch { setMsg({ ok: false, t: "Could not reach the server. Check your connection and try again." }); }
      setBusy(false);
    }}>
      <div className="flex gap-2"><input name="email" type="email" required aria-label="Email address" placeholder="you@example.com" className="field min-w-0 flex-1" /><button disabled={busy} className="btn bg-accent text-on-accent">Subscribe</button></div>
      <p role="status" className="mt-2 min-h-6 text-[.95rem]">{msg?.t}</p>
    </form>
  );
}
