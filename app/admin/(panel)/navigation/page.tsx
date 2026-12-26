import { NavManager } from "@/components/admin/managers";
import { staffPage } from "@/lib/auth";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Navigation Menus" };
export default async function Page() { await staffPage("super_admin"); const db = await userDb(), [n, p, c] = await Promise.all([db.from("navigation_items").select("*").order("sort_order"), db.from("pages").select("id,title").order("title"), db.from("categories").select("id,name").order("sort_order")]); return <NavManager rows={(n.data ?? []) as any} pages={(p.data ?? []).map((x: any) => ({ id: x.id, name: x.title }))} categories={(c.data ?? []) as any} />; }
