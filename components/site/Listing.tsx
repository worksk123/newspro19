import { searchArticles } from "@/lib/site";
import type { Card } from "@/lib/types";
import { Lead, Pager, Ranked, RowCard, Wire } from "./cards";
/** Story lists: the newest pictured story leads page one, with the most read stories of the site alongside. */
export async function Listing({ items, total, page, size, tz, path, empty, lead = true }: { items: Card[]; total: number; page: number; size: number; tz: string; path: string; empty: string; lead?: boolean }) {
  const read = (await searchArticles({ sort: "views", size: 5, days: 30 })).items.filter((a) => a.view_count > 0), ranked = read.length >= 3;
  const latest = ranked ? [] : (await searchArticles({ sort: "newest", size: 12 })).items.filter((a) => !items.some((b) => b.id === a.id)).slice(0, 6);
  const top = lead && page === 1 && items.length > 2 ? items.find((a) => a.featured_image) : undefined, side = ranked || latest.length > 0;
  return (
    <div className="grid gap-12 lg:grid-cols-12">
      <div className={side ? "lg:col-span-8" : "lg:col-span-12"}>
        {!items.length ? <p className="py-6 text-[1.2rem] text-muted">{empty}</p> : <>
          {top ? <div className="mb-8"><Lead a={top} tz={tz} /></div> : null}
          {items.filter((a) => a !== top).map((a) => <RowCard key={a.id} a={a} tz={tz} H="h2" big />)}
          <Pager page={page} pages={Math.ceil(total / size)} make={(n) => (n === 1 ? path : `${path}${path.includes("?") ? "&" : "?"}page=${n}`)} />
        </>}
      </div>
      {side ? <aside className="lg:col-span-4"><div className="rule lg:sticky lg:top-24"><h2 className="mb-5 text-[1.35rem] font-extrabold">{ranked ? "Most read" : "Latest news"}</h2>{ranked ? <Ranked items={read} cols="" /> : <Wire items={latest} tz={tz} />}</div></aside> : null}
    </div>
  );
}
export const pageNo = (v: string | string[] | undefined) => Math.min(Math.max(1, Math.floor(Number(v)) || 1), 5000);
