import { notFound } from "next/navigation";
import { Badge, Panel, roleName, when } from "@/components/admin/bits";
import { UserActions } from "@/components/admin/managers";
import { PageHead } from "@/components/admin/ui";
import { staffPage } from "@/lib/auth";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "User" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await staffPage("super_admin"), { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound(); const db = await userDb(), { settings: s } = await getSite(), tz = s.general.timezone;
  const [{ data: u }, { data: author }, { data: log }] = await Promise.all([db.from("user_admin").select("*").eq("id", id).maybeSingle(), db.from("authors").select("name,slug").eq("user_id", id).maybeSingle(), db.from("activity_logs").select("id,action,label,created_at").eq("actor_id", id).order("created_at", { ascending: false }).limit(20)]); if (!u) notFound();
  return <><PageHead title={u.full_name || u.email} /><div className="grid items-start gap-6 lg:grid-cols-2"><Panel title="Account"><div className="flex items-center gap-4">{u.avatar_url ? <img src={u.avatar_url} alt="" className="size-20 rounded-full object-cover" /> : null}<dl className="grid grid-cols-[8rem_1fr] gap-y-2"><dt className="text-muted">Email</dt><dd className="break-all">{u.email}</dd><dt className="text-muted">Registered</dt><dd>{when(u.created_at, tz)}</dd><dt className="text-muted">Status</dt><dd><Badge s={u.status} /></dd><dt className="text-muted">Role</dt><dd>{roleName[u.role] ?? "Reader"}</dd><dt className="text-muted">Byline</dt><dd>{author?.name ?? "None"}</dd></dl></div><div className="mt-5 border-t border-line pt-4"><UserActions id={u.id} name={u.full_name || u.email} status={u.status} role={u.role} self={u.id === me.id} /></div></Panel>
    <Panel title="Newsroom activity">{log?.length ? <ul>{log.map((l: any) => <li key={l.id} className="border-t border-line py-2 first:border-0"><strong>{l.action.replace(".", " ")}</strong> {l.label}<span className="block text-muted">{when(l.created_at, tz)}</span></li>)}</ul> : <p className="text-muted">No newsroom activity.</p>}</Panel></div></>;
}
