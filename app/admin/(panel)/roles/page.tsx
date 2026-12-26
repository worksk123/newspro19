import { Panel, T, roleName } from "@/components/admin/bits";
import { UserActions } from "@/components/admin/managers";
import { AddLink, PageHead } from "@/components/admin/ui";
import { staffPage } from "@/lib/auth";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "User Roles" };
const what = [["Write and edit own drafts", 1, 1, 1], ["Upload images", 1, 1, 1], ["Publish, schedule and unpublish", 1, 1, 0], ["Edit everyone's articles", 1, 1, 0], ["Categories, tags, authors, pages, homepage", 1, 1, 0], ["Menus, branding, SEO and settings", 1, 0, 0], ["Users, roles and newsletter list", 1, 0, 0]] as const;
export default async function Page() {
  const me = await staffPage("super_admin"), { data } = await (await userDb()).from("user_admin").select("*").not("role", "is", null).order("created_at");
  return <><PageHead title="User Roles" note="To add someone, ask them to register on the website, then give them a role."><AddLink href="/admin/users?role=reader">Give someone a role</AddLink></PageHead><div className="grid gap-6"><Panel title="Newsroom team"><T head={["Name", "Email", "Role", "Change"]}>{(data ?? []).map((u: any) => <tr key={u.id}><td className="font-semibold">{u.full_name || "No name"}</td><td>{u.email}</td><td>{roleName[u.role]}</td><td><UserActions id={u.id} name={u.full_name || u.email} status={u.status} role={u.role} self={u.id === me.id} /></td></tr>)}</T></Panel><Panel title="What each role can do"><T head={["", "Super Admin", "Editor", "Author"]}>{what.map(([l, ...v]) => <tr key={l}><td>{l}</td>{v.map((x, i) => <td key={i} className={x ? "font-semibold text-link" : "text-muted"}>{x ? "Yes" : "No"}</td>)}</tr>)}</T></Panel></div></>;
}
