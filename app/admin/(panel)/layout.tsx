import type { Metadata } from "next";
import { Shell } from "@/components/admin/ui";
import { staffPage } from "@/lib/auth";
import { ago } from "@/lib/format";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata: Metadata = { title: { default: "Newsroom", template: "%s | Newsroom" }, robots: { index: false, follow: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await staffPage(), db = await userDb(), { settings: s } = await getSite();
  const [{ data }, { count }] = await Promise.all([db.from("notifications").select("id,title,body,link,read_at,created_at").eq("user_id", me.id).order("created_at", { ascending: false }).limit(8), db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", me.id).is("read_at", null)]);
  return <Shell me={{ name: me.full_name || me.email, email: me.email, role: me.role, avatar: me.avatar_url }} siteName={s.general.name} unread={count ?? 0} notices={(data ?? []).map((n: any) => ({ ...n, when: ago(n.created_at, s.general.timezone) }))}>{children}</Shell>;
}
