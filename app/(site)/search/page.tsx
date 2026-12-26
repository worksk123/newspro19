import type { Metadata } from "next";
import { Listing, pageNo } from "@/components/site/Listing";
import { SearchBox } from "@/components/site/client";
import { num } from "@/lib/format";
import { getSite, searchArticles } from "@/lib/site";
export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } };
const sorts = [["relevance", "Best match"], ["newest", "Newest first"], ["oldest", "Oldest first"], ["views", "Most read"]], times = [["", "Any time"], ["1", "Past day"], ["7", "Past week"], ["30", "Past month"], ["365", "Past year"]];
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams, q = (p.q ?? "").slice(0, 120), page = pageNo(p.page), sort = sorts.some((s) => s[0] === p.sort) ? p.sort! : "relevance", days = times.some((t) => t[0] === p.days) ? p.days ?? "" : "";
  const site = await getSite(), r = q || p.category ? await searchArticles({ q, category: p.category, sort, days: Number(days) || undefined, page }) : null;
  const path = "/search?" + new URLSearchParams(Object.entries({ q, category: p.category ?? "", sort, days }).filter(([, v]) => v)).toString();
  return (
    <div className="wrap pt-10">
      <h1 className="mb-5 text-[2.2rem] font-extrabold">Search</h1>
      <div className="max-w-3xl"><SearchBox key={q} initial={q} /></div>
      <form action="/search" className="mt-4 mb-8 flex flex-wrap items-end gap-3">
        <input type="hidden" name="q" value={q} />
        <label className="grid gap-1 text-[.92rem]">Section<select name="category" defaultValue={p.category ?? ""} className="field"><option value="">All sections</option>{site.categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></label>
        <label className="grid gap-1 text-[.92rem]">Published<select name="days" defaultValue={days} className="field">{times.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="grid gap-1 text-[.92rem]">Sort by<select name="sort" defaultValue={sort} className="field">{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <button className="btn btn-primary">Apply</button>
      </form>
      {r ? <><p role="status" className="mb-5 text-muted">{num(r.total)} {r.total === 1 ? "result" : "results"}{q ? ` for “${q}”` : ""}</p><Listing {...r} page={page} size={12} tz={site.settings.general.timezone} path={path} lead={false} empty="Nothing matched. Try fewer words, or choose All sections and Any time." /></> : <p className="text-muted">Type a word, a topic or a tag to find stories.</p>}
    </div>
  );
}
