import { HomeBuilder } from "@/components/admin/managers";
import { staffPage } from "@/lib/auth";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Homepage Builder" };
export default async function Page() {
  await staffPage("editor"); const db = await userDb(), [{ data }, { data: cats }] = await Promise.all([db.from("homepage_sections").select("*").order("sort_order").order("created_at"), db.from("categories").select("id,name").order("sort_order")]), ids = (data ?? []).flatMap((s: any) => s.article_ids);
  const { data: t } = ids.length ? await db.from("article_cards").select("id,title").in("id", ids) : { data: [] };
  return <HomeBuilder rows={(data ?? []) as any} categories={(cats ?? []) as any} titles={Object.fromEntries((t ?? []).map((x: any) => [x.id, x.title]))} />;
}
