import { AuthorManager } from "@/components/admin/managers";
import { staffPage } from "@/lib/auth";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Authors" };
export default async function Page() { await staffPage("editor"); const db = await userDb(), [{ data }, { data: staff }] = await Promise.all([db.from("authors").select("*").order("name"), db.from("user_admin").select("id,full_name,email,role").not("role", "is", null)]); return <AuthorManager rows={(data ?? []) as any} staff={(staff ?? []).map((s: any) => ({ id: s.id, name: s.full_name || s.email }))} />; }
