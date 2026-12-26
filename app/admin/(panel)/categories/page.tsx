import { CategoryManager } from "@/components/admin/managers";
import { staffPage } from "@/lib/auth";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Categories" };
export default async function Page() { await staffPage("editor"); const { data } = await (await userDb()).from("category_admin").select("*").order("sort_order").order("name"); return <CategoryManager rows={(data ?? []) as any} />; }
