import Link from "next/link";
import type { Site } from "@/lib/types";
import { AccountLink, HeaderTools, NavLink, NewsletterForm, ThemeToggle, Ticker } from "./client";
import { safeUrl } from "@/lib/format";
import { supabaseEnv } from "@/lib/supabase";

function Brand({ site, onDark, size = "text-[1.75rem] lg:text-[2.9rem]" }: { site: Site; onDark?: boolean; size?: string }) {
  const g = site.settings.general, src = onDark ? site.settings.footer.logo || g.logoDark || g.logo : g.logo;
  if (!src) return <span className={`brand font-head font-extrabold leading-none tracking-[-.02em] ${size} ${onDark ? "" : "text-link dark:text-ink"}`}>{g.name}</span>;
  return <><img src={src} alt={g.name} className={`max-h-12 w-auto ${!onDark && g.logoDark ? "dark:hidden" : ""}`} />{!onDark && g.logoDark ? <img src={g.logoDark} alt="" className="hidden max-h-12 w-auto dark:block" /> : null}</>;
}
const socialNames: Record<string, string> = { facebook: "Facebook", x: "X", instagram: "Instagram", youtube: "YouTube", telegram: "Telegram", whatsapp: "WhatsApp", linkedin: "LinkedIn" };
export const socials = (site: Site) => Object.entries(site.settings.general.social).filter(([k, v]) => socialNames[k] && safeUrl(v)).map(([k, v]) => ({ name: socialNames[k], href: v }));

export function Header({ site }: { site: Site }) {
  const { header: h, general: g, theme } = site.settings, nav = site.navigation.filter((n) => n.location === "header"), tops = site.categories.filter((c) => !c.parent_id);
  const today = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: g.timezone }).format(new Date());
  const more = tops.filter((c) => !nav.some((n) => n.href === `/category/${c.slug}`)); // the menu above already lists the others
  const compact = h.layout === "compact", centered = h.layout === "centered";
  const menu = <ul className="flex items-center gap-x-6 whitespace-nowrap">{nav.map((n) => <li key={n.id}><NavLink href={n.href}>{n.label}</NavLink></li>)}</ul>;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-accent focus:p-3 focus:text-on-accent">Skip to the news</a>
      {h.showUtilityBar ? (
        <div className="bg-secondary text-on-secondary max-lg:hidden"><div className="wrap flex h-10 items-center justify-between text-[.9rem]">
          <span>{today}</span>
          <div className="flex items-center gap-5">{socials(site).slice(0, 5).map((s) => <a key={s.name} href={s.href} target="_blank" rel="noopener" className="hover:underline">{s.name}</a>)}<AccountLink className="font-semibold hover:underline" />{theme.allowToggle ? <ThemeToggle className="-mr-2" /> : null}</div>
        </div></div>
      ) : null}
      <header className={`z-40 bg-bg ${h.sticky ? `sticky top-0 ${compact || !nav.length ? "" : "lg:top-[-6.5rem]"}` : "relative"}`}>
        <div className="relative border-b border-line"><div className={`wrap flex items-center gap-4 ${compact ? "py-2" : "py-3 lg:h-[6.5rem] lg:py-0"}`}>
          {centered ? <span className="flex-1 text-muted max-lg:hidden">{g.tagline}</span> : null}
          <Link href="/" aria-label={`${g.name}, home`} className="flex items-center"><Brand site={site} size={compact ? "text-[1.6rem]" : undefined} /></Link>
          {!centered && !compact && g.tagline ? <span className="border-l border-line pl-4 text-[1.05rem] text-muted max-lg:hidden">{g.tagline}</span> : null}
          {compact ? <nav aria-label="Main" className="scroll-x min-w-0 flex-1 pl-6 max-lg:hidden">{menu}</nav> : null}
          <div className="ml-auto flex flex-none items-center justify-end lg:data-[c=true]:flex-1" data-c={centered}><HeaderTools nav={nav} categories={site.categories} name={g.name} /></div>
        </div></div>
        {!compact && nav.length ? <nav aria-label="Main" className="bg-primary text-on-primary max-lg:hidden"><div className={`wrap scroll-x flex ${centered ? "justify-center" : ""}`}>{menu}</div></nav> : null}
      </header>
      {h.showCategoryBar && tops.length ? <nav aria-label="More sections" className={`${more.length ? "" : "lg:hidden"} border-b border-line`}><ul className="wrap scroll-x flex gap-x-5 whitespace-nowrap text-[.93rem]">{tops.filter((c) => !more.includes(c)).map((c) => <li key={c.id} className="lg:hidden"><Link href={`/category/${c.slug}`} className="block py-2 text-muted hover:text-link">{c.name}</Link></li>)}{more.map((c) => <li key={c.id}><Link href={`/category/${c.slug}`} className="block py-2 text-muted hover:text-link">{c.name}</Link></li>)}</ul></nav> : null}
      {h.showBreaking && site.breaking.length ? <Ticker items={site.breaking} label={h.breakingLabel || "Breaking"} /> : null}
    </>
  );
}
export function Footer({ site }: { site: Site }) {
  const { footer: f, general: g } = site.settings, items = site.navigation.filter((n) => n.location === "footer"), groups = [...new Set(items.map((n) => n.group))], env = supabaseEnv();
  return (
    <footer className="mt-16 bg-secondary text-on-secondary">
      <div className="wrap grid gap-10 py-12 md:grid-cols-12">
        <div className="md:col-span-4">
          <Link href="/" className="inline-block"><Brand site={site} onDark size="text-[1.7rem]" /></Link>
          {f.description ? <p className="mt-4 max-w-sm opacity-85">{f.description}</p> : null}
          {g.email ? <p className="mt-3"><a href={`mailto:${g.email}`} className="underline underline-offset-4">{g.email}</a></p> : null}
          {f.showSocial && socials(site).length ? <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2">{socials(site).map((s) => <li key={s.name}><a href={s.href} target="_blank" rel="noopener" className="hover:underline">{s.name}</a></li>)}</ul> : null}
        </div>
        {f.showNavigation ? <div className="grid gap-8 sm:grid-cols-3 md:col-span-8">{groups.map((gr) => <nav key={gr} aria-label={gr || "Footer"}><h2 className="text-[1.05rem]">{gr || "More"}</h2><ul className="mt-3 grid gap-2">{items.filter((n) => n.group === gr).map((n) => <li key={n.id}><Link href={n.href} className="opacity-85 hover:underline hover:opacity-100">{n.label}</Link></li>)}</ul></nav>)}</div> : null}
        {f.showNewsletter ? <div className="md:col-span-12 md:max-w-lg"><NewsletterForm url={env.url} apiKey={env.key} /></div> : null}
      </div>
      <div className="border-t border-current/20"><p className="wrap py-5 text-[.92rem] opacity-85">{f.copyright.replace("{year}", String(new Date().getFullYear())).replace("{name}", g.name)}</p></div>
    </footer>
  );
}
