import { TagManager } from "@/components/admin/managers";
import { Pages } from "@/components/admin/bits";
import { staffPage } from "@/lib/auth";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Tags" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await staffPage("editor"); const p = await searchParams, page = Math.max(1, Math.floor(Number(p.page)) || 1), q = (p.q ?? "").slice(0, 60);
  let r = (await userDb()).from("tag_admin").select("*", { count: "exact" }); if (q) r = r.ilike("name", `%${q.replace(/[%_\\*]/g, " ")}%`);
  const { data, count } = await r.order("name").range((page - 1) * 40, page * 40 - 1);
  return <><TagManager rows={(data ?? []) as any} /><form className="mt-4 flex max-w-md gap-2"><input name="q" type="search" defaultValue={q} aria-label="Search tags" placeholder="Search tags" className="field" /><button className="btn btn-line">Search</button></form><Pages page={page} total={count ?? 0} size={40} make={(n) => `?q=${encodeURIComponent(q)}&page=${n}`} /></>;
}
