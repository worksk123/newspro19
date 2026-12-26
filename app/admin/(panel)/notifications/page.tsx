import Link from "next/link";
import { Panel, when } from "@/components/admin/bits";
import { MarkRead } from "@/components/admin/managers";
import { PageHead } from "@/components/admin/ui";
import { staffPage } from "@/lib/auth";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Notifications" };
export default async function Page() { const me = await staffPage(), { settings: s } = await getSite(), { data } = await (await userDb()).from("notifications").select("*").eq("user_id", me.id).order("created_at", { ascending: false }).limit(100); return <><PageHead title="Notifications" note="Kept for 90 days.">{data?.some((n: any) => !n.read_at) ? <MarkRead /> : null}</PageHead><Panel>{data?.length ? <ul>{data.map((n: any) => <li key={n.id} className={`border-t border-line py-3 pl-3 first:border-t-0 ${n.read_at ? "" : "border-l-4 border-l-accent"}`}><Link href={n.link || "/admin"} className="font-semibold hover:underline">{n.title}</Link><p>{n.body}</p><p className="text-muted">{when(n.created_at, s.general.timezone)}</p></li>)}</ul> : <p className="text-muted">Reviews, publications and role changes show here.</p>}</Panel></>; }
