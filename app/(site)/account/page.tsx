import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { Pic } from "@/components/site/cards";
import { ProfileForm, RemoveButton } from "@/components/site/forms";
import { getMe } from "@/lib/auth";
import { ago, fmtDate } from "@/lib/format";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
import type { Card } from "@/lib/types";
export const metadata: Metadata = { title: "Your account", robots: { index: false } };
const tabs = [["", "Saved articles"], ["history", "Reading history"], ["profile", "Profile"]];
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await getMe(); if (!me) redirect("/login?next=/account");
  const tab = (await searchParams).tab ?? "", { settings: s } = await getSite(), tz = s.general.timezone, db = await userDb();
  let rows: { a: Card; at: string }[] = [];
  if (tab !== "profile") {
    const col = tab === "history" ? "read_at" : "created_at";
    const { data } = await db.from(tab === "history" ? "reading_history" : "bookmarks").select(`article_id,${col}`).eq("user_id", me.id).order(col, { ascending: false }).limit(60);
    const list = (data ?? []) as any[], ids = list.map((x) => x.article_id);
    const { data: cards } = ids.length ? await db.from("article_cards").select("*").in("id", ids) : { data: [] };
    rows = list.flatMap((x) => { const a = (cards as Card[]).find((c) => c.id === x.article_id); return a ? [{ a, at: x[col] }] : []; });
  }
  return (
    <div className="wrap pt-10">
      <header className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-[2.2rem] font-extrabold">{me.full_name || me.email}</h1><p className="text-muted">Member since {fmtDate(me.created_at, tz)}</p></div>
        <div className="flex gap-3">{me.role ? <Link href="/admin" className="btn btn-primary">Open newsroom</Link> : null}<form action={logout}><button className="btn btn-line">Sign out</button></form></div></header>
      <nav aria-label="Account" className="scroll-x mt-8 mb-8 flex gap-6 border-b border-line">{tabs.map(([k, l]) => <Link key={k} href={k ? `/account?tab=${k}` : "/account"} aria-current={tab === k ? "page" : undefined} className={`-mb-px shrink-0 border-b-3 py-3 font-semibold ${tab === k ? "border-accent" : "border-transparent text-muted"}`}>{l}</Link>)}</nav>
      {tab === "profile" ? <div className="grid max-w-md gap-8"><ProfileForm name={me.full_name} email={me.email} avatar={me.avatar_url} /><p><Link href="/reset-password" className="text-link underline">Change your password</Link></p></div>
        : !rows.length ? <p className="text-[1.1rem] text-muted">{tab === "history" ? "Articles you read while signed in are listed here." : "Press Save on any article to keep it here."}</p>
        : <div className="max-w-4xl">{tab === "history" ? <div className="mb-4 text-right"><RemoveButton kind="history" /></div> : null}{rows.map(({ a, at }) => (
          <article key={a.id} className="flex items-center gap-4 border-t border-line py-4">{a.featured_image ? <div className="w-24 shrink-0"><Pic a={{ ...a, image_alt: "" }} sizes="96px" /></div> : null}<div className="min-w-0 flex-1"><h2 className="text-[1.05rem]"><Link href={`/news/${a.slug}`} className="hl">{a.title}</Link></h2><p className="text-[.9rem] text-muted">{tab === "history" ? "Read" : "Saved"} {ago(at, tz).toLowerCase()}</p></div><RemoveButton id={a.id} kind={tab === "history" ? "history" : "saved"} /></article>))}</div>}
    </div>
  );
}
