import type { Card } from "@/lib/types";
import { Pager, RowCard } from "./cards";
export function Listing({ items, total, page, size, tz, path, empty }: { items: Card[]; total: number; page: number; size: number; tz: string; path: string; empty: string }) {
  if (!items.length) return <p className="py-10 text-[1.1rem] text-muted">{empty}</p>;
  return <><div className="max-w-[66rem]">{items.map((a) => <RowCard key={a.id} a={a} tz={tz} H="h2" big />)}</div><Pager page={page} pages={Math.ceil(total / size)} make={(n) => (n === 1 ? path : `${path}${path.includes("?") ? "&" : "?"}page=${n}`)} /></>;
}
export const pageNo = (v: string | string[] | undefined) => Math.min(Math.max(1, Math.floor(Number(v)) || 1), 5000);
