import { Pages, Panel, T, when } from "@/components/admin/bits";
import { PageHead } from "@/components/admin/ui";
import { staffPage } from "@/lib/auth";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Activity Logs" };
const types = ["article", "category", "page", "settings", "user", "homepage section", "menu item", "author", "image", "tag"];
export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string; page?: string }> }) {
  await staffPage("editor"); const p = await searchParams, page = Math.max(1, Math.floor(Number(p.page)) || 1), { settings: s } = await getSite(); let r = (await userDb()).from("activity_logs").select("*", { count: "exact" }); if (types.includes(p.type ?? "")) r = r.eq("entity_type", p.type!);
  const { data, count } = await r.order("created_at", { ascending: false }).range((page - 1) * 40, page * 40 - 1);
  return <><PageHead title="Activity Logs" note="Recorded by the database for every change. Nobody can edit this list from the website." /><Panel><form className="mb-3 flex gap-2"><select name="type" aria-label="Type" defaultValue={p.type ?? ""} className="field !w-auto"><option value="">Everything</option>{types.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}</select><button className="btn btn-line">Filter</button></form>{data?.length ? <T head={["When", "Who", "What", "Item"]}>{data.map((l: any) => <tr key={l.id}><td className="whitespace-nowrap">{when(l.created_at, s.general.timezone)}</td><td>{l.actor_name}</td><td className="font-semibold">{(l.action[0].toUpperCase() + l.action.slice(1)).replace(".", " ")}</td><td>{l.label}</td></tr>)}</T> : <p className="text-muted">No activity yet.</p>}<Pages page={page} total={count ?? 0} size={40} make={(n) => `?type=${encodeURIComponent(p.type ?? "")}&page=${n}`} /></Panel></>;
}
