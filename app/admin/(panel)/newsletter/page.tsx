import { Badge, Pages, Panel, T, when } from "@/components/admin/bits";
import { CsvButton, RemoveSubscriber } from "@/components/admin/managers";
import { PageHead } from "@/components/admin/ui";
import { staffPage } from "@/lib/auth";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Newsletter" };
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await staffPage("super_admin"); const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1), { settings: s } = await getSite(), size = 500;
  const { data, count } = await (await userDb()).from("newsletter_subscribers").select("*", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1), rows = (data ?? []) as any[];
  return <><PageHead title="Newsletter" note="People who asked for the newsletter. Send it with an email service of your choice, using this list."><CsvButton name="newsletter-subscribers.csv" rows={[["Email", "Status", "Subscribed", "Unsubscribe link"], ...rows.map((r) => [r.email, r.status, r.created_at, `/newsletter/unsubscribe?token=${r.token}`])]} /></PageHead><Panel>{rows.length ? <T head={["Email", "Status", "Subscribed", "Actions"]}>{rows.map((r) => <tr key={r.id}><td>{r.email}</td><td><Badge s={r.status === "subscribed" ? "active" : "Unsubscribed"} /></td><td>{when(r.created_at, s.general.timezone)}</td><td><RemoveSubscriber id={r.id} email={r.email} /></td></tr>)}</T> : <p className="text-muted">No subscribers yet. The form is on the homepage.</p>}<Pages page={page} total={count ?? 0} size={size} make={(n) => `?page=${n}`} /></Panel></>;
}
