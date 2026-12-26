import Link from "next/link";
import { Panel } from "@/components/admin/bits";
import { Rows, Traffic } from "@/components/admin/charts";
import { AddLink, PageHead } from "@/components/admin/ui";
import { can, staffPage } from "@/lib/auth";
import { ago, num } from "@/lib/format";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export default async function Page({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const me = await staffPage(), db = await userDb(), denied = (await searchParams).denied; await db.rpc("publish_due");
  const [{ data: s, error }, { data: a }, { settings }] = await Promise.all([db.rpc("dashboard_stats"), db.rpc("analytics", { p_days: 30 }), getSite()]);
  if (error || !s || !a) throw new Error(error?.message ?? "Statistics are not available");
  const tz = settings.general.timezone, L = (n: number, l: string, h: string) => <Link key={l} href={h} className="block border-l border-line px-5 py-1 first:border-0 hover:text-link"><span className="block text-[1.95rem] font-bold leading-tight tabular-nums">{num(n)}</span><span className="text-muted">{l}</span></Link>;
  return (
    <><PageHead title="Overview"><AddLink href="/admin/articles/new">Add new article</AddLink></PageHead>
      {denied ? <p role="alert" className="mb-5 border-l-4 border-danger bg-raised p-4">Your role does not have access to that page.</p> : null}
      <div className="grid gap-6">
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Articles"><div className="grid grid-cols-2 gap-y-4 sm:grid-cols-5">{L(s.total, "Total", "/admin/articles")}{L(s.published, "Published", "/admin/articles?status=published")}{L(s.draft, "Drafts", "/admin/articles?status=draft")}{L(s.review, "In review", "/admin/articles?status=review")}{L(s.scheduled, "Scheduled", "/admin/articles?status=scheduled")}</div></Panel>
          <Panel title="Views"><div className="grid grid-cols-2 gap-y-4 sm:grid-cols-4">{L(s.views_today, "Today", "/admin/analytics")}{L(s.views_week, "This week", "/admin/analytics")}{L(s.views_month, "This month", "/admin/analytics")}{L(s.views_total, "All time", "/admin/analytics")}</div></Panel>
        </div>
        <div className="grid gap-6 xl:grid-cols-3"><Panel title="Traffic" className="xl:col-span-2"><Traffic daily={a.daily} weekly={a.weekly} monthly={a.monthly} /></Panel><Panel title="Most viewed, last 30 days"><Rows rows={a.articles.slice(0, 7)} empty="Views show here after readers open articles." /></Panel></div>
        <div className="grid gap-6 xl:grid-cols-3">
          <Panel title="Recently published" className="xl:col-span-2" action={<Link href="/admin/articles?status=published" className="text-link hover:underline">All published</Link>}>{s.recent.length ? <ul>{s.recent.map((r: any) => <li key={r.id} className="flex items-baseline justify-between gap-4 border-t border-line py-2.5 first:border-0"><span className="min-w-0"><Link href={`/admin/articles/${r.id}`} className="font-semibold hover:underline">{r.title}</Link><span className="block text-muted">{r.category_name ?? "No category"}, {ago(r.published_at, tz).toLowerCase()}</span></span><span className="shrink-0 tabular-nums text-muted">{num(r.view_count)} {r.view_count === 1 ? "view" : "views"}</span></li>)}</ul> : <p className="text-muted">Nothing is published yet. <Link href="/admin/articles/new" className="text-link underline">Write the first article</Link>.</p>}</Panel>
          <div className="grid content-start gap-6"><Panel title="People"><div className="grid grid-cols-2">{L(s.users, "Registered users", can(me, "super_admin") ? "/admin/users" : "/admin")}{L(s.authors, "Active authors", can(me, "editor") ? "/admin/authors" : "/admin")}</div></Panel><Panel title="Categories, last 30 days"><Rows rows={a.categories.slice(0, 6)} empty="No views yet." /></Panel></div>
        </div>
      </div></>
  );
}
