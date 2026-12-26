import Link from "next/link";
import { Badge, Pages, Panel, T, roleName, when } from "@/components/admin/bits";
import { UserActions } from "@/components/admin/managers";
import { PageHead } from "@/components/admin/ui";
import { staffPage } from "@/lib/auth";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "All Users" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await staffPage("super_admin"), p = await searchParams, page = Math.max(1, Math.floor(Number(p.page)) || 1), q = (p.q ?? "").replace(/[%_\\,()"*]/g, " ").trim().slice(0, 80), { settings: s } = await getSite();
  let r = (await userDb()).from("user_admin").select("*", { count: "exact" });
  if (q) r = r.or(`full_name.ilike."%${q}%",email.ilike."%${q}%"`); if (p.status === "active" || p.status === "blocked") r = r.eq("status", p.status); if (p.role === "reader") r = r.is("role", null); else if (roleName[p.role ?? ""]) r = r.eq("role", p.role!);
  const { data, count } = await r.order("created_at", { ascending: false }).range((page - 1) * 25, page * 25 - 1);
  return <><PageHead title="All Users" note="Everyone who registered on the website." /><Panel><form className="mb-4 flex flex-wrap gap-2"><input name="q" type="search" defaultValue={p.q} aria-label="Search users" placeholder="Search by name or email" className="field min-w-0 flex-1 basis-56" /><select name="status" aria-label="Status" defaultValue={p.status ?? ""} className="field !w-auto"><option value="">Any status</option><option value="active">Active</option><option value="blocked">Blocked</option></select><select name="role" aria-label="Role" defaultValue={p.role ?? ""} className="field !w-auto"><option value="">Any role</option><option value="reader">Reader</option>{Object.entries(roleName).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button className="btn btn-line">Filter</button></form>
    {data?.length ? <T head={["Name", "Email", "Registered", "Status", "Role and access"]}>{data.map((u: any) => <tr key={u.id}><td><Link href={`/admin/users/${u.id}`} className="font-semibold hover:underline">{u.full_name || "No name"}</Link></td><td>{u.email}</td><td className="whitespace-nowrap">{when(u.created_at, s.general.timezone)}</td><td><Badge s={u.status} /></td><td><UserActions id={u.id} name={u.full_name || u.email} status={u.status} role={u.role} self={u.id === me.id} /></td></tr>)}</T> : <p className="text-muted">No users match.</p>}<Pages page={page} total={count ?? 0} size={25} make={(n) => "?" + new URLSearchParams({ q, status: p.status ?? "", role: p.role ?? "", page: String(n) })} /></Panel></>;
}
