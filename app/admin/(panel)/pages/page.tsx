import Link from "next/link";
import { Badge, Panel, T, when } from "@/components/admin/bits";
import { DeletePage } from "@/components/admin/managers";
import { AddLink, PageHead } from "@/components/admin/ui";
import { staffPage } from "@/lib/auth";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Pages" };
export default async function Page() { await staffPage("editor"); const { settings: s } = await getSite(), { data } = await (await userDb()).from("pages").select("id,title,slug,is_published,updated_at").order("title"); return <><PageHead title="Pages" note="About, contact, policies and any other page."><AddLink href="/admin/pages/new">Add page</AddLink></PageHead><Panel><T head={["Title", "Address", "Status", "Updated", "Actions"]}>{(data ?? []).map((p: any) => <tr key={p.id}><td><Link href={`/admin/pages/${p.id}`} className="font-semibold hover:underline">{p.title}</Link></td><td className="text-muted">/{p.slug}</td><td><Badge s={p.is_published ? "published" : "draft"} /></td><td className="whitespace-nowrap">{when(p.updated_at, s.general.timezone)}</td><td><span className="flex gap-1.5"><Link href={`/admin/pages/${p.id}`} className="btn btn-line btn-sm">Edit</Link>{p.is_published ? <Link href={`/${p.slug}`} target="_blank" className="btn btn-line btn-sm">View</Link> : null}<DeletePage id={p.id} title={p.title} /></span></td></tr>)}</T></Panel></>; }
