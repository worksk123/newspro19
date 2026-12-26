import Link from "next/link";
import { ArticleTable, type Row } from "@/components/admin/managers";
import { Pages, Panel, when } from "@/components/admin/bits";
import { AddLink, PageHead } from "@/components/admin/ui";
import { staffPage } from "@/lib/auth";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "All Articles" };
const tabs = [["", "All"], ["published", "Published"], ["draft", "Drafts"], ["review", "In review"], ["scheduled", "Scheduled"], ["trash", "Trash"]], size = 20;
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await staffPage(), p = await searchParams, db = await userDb(), { settings: s } = await getSite(); await db.rpc("publish_due");
  const status = tabs.some((t) => t[0] === p.status) ? p.status ?? "" : "", sort = ["title", "view_count", "published_at", "updated_at"].includes(p.sort ?? "") ? p.sort! : "updated_at", dir = p.dir === "asc" ? "asc" : "desc", page = Math.max(1, Math.floor(Number(p.page)) || 1), q = (p.q ?? "").trim().slice(0, 100);
  let r = db.from("article_admin").select("*", { count: "exact" });
  r = status ? r.eq("status", status) : r.neq("status", "trash");
  if (q) r = r.ilike("title", `%${q.replace(/[%_\\*]/g, " ")}%`);
  if (/^[0-9a-f-]{36}$/.test(p.category ?? "")) r = r.eq("category_id", p.category!);
  if (/^[0-9a-f-]{36}$/.test(p.author ?? "")) r = r.eq("author_id", p.author!);
  const [{ data, count }, { data: cats }, { data: authors }] = await Promise.all([r.order(sort, { ascending: dir === "asc", nullsFirst: false }).range((page - 1) * size, page * size - 1), db.from("categories").select("id,name").is("parent_id", null).order("sort_order"), db.from("authors").select("id,name").order("name")]);
  const url = (o: Record<string, string>) => "/admin/articles?" + new URLSearchParams(Object.entries({ status, q, category: p.category ?? "", author: p.author ?? "", ...o }).filter(([, v]) => v)).toString(), tz = s.general.timezone;
  const rows: Row[] = (data ?? []).map((a: any) => ({ ...a, published: a.status === "draft" || a.status === "review" ? "Not published" : when(a.published_at, tz), updated: when(a.updated_at, tz) }));
  return <><PageHead title="All Articles"><AddLink href="/admin/articles/new">Add new article</AddLink></PageHead>
    <nav aria-label="Status" className="scroll-x mb-4 flex gap-5 border-b border-line">{tabs.map(([k, l]) => <Link key={k} href={url({ status: k })} aria-current={status === k ? "page" : undefined} className={`-mb-px shrink-0 border-b-3 py-2.5 font-semibold ${status === k ? "border-accent" : "border-transparent text-muted"}`}>{l}</Link>)}</nav>
    <Panel><form className="mb-4 flex flex-wrap gap-2"><input type="hidden" name="status" value={status} /><input name="q" type="search" defaultValue={q} aria-label="Search headlines" placeholder="Search headlines" className="field min-w-0 flex-1 basis-52" /><select name="category" aria-label="Category" defaultValue={p.category ?? ""} className="field !w-auto"><option value="">All categories</option>{cats?.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><select name="author" aria-label="Author" defaultValue={p.author ?? ""} className="field !w-auto"><option value="">All authors</option>{authors?.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="btn btn-line">Filter</button></form>
      <ArticleTable key={status + page + q} rows={rows} sort={sort} dir={dir} base={url({ x: "1" }).replace("x=1", "")} categories={(cats ?? []) as any} role={me.role} trash={status === "trash"} /><Pages page={page} total={count ?? 0} size={size} make={(n) => url({ sort, dir, page: String(n) })} /></Panel></>;
}
