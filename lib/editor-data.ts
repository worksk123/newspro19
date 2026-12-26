import type { Me } from "./auth";
import { getSite, siteUrl } from "./site";
import { userDb } from "./supabase";
/** Choices every article form needs. */
export async function editorData(me: Me) {
  const db = await userDb(), { settings } = await getSite();
  const [c, a, t, base] = await Promise.all([db.from("categories").select("id,name,parent_id").order("sort_order"), db.from("authors").select("id,name").eq("is_active", true).order("name"), db.from("tags").select("name").order("name").limit(500), siteUrl(settings)]);
  return { categories: (c.data ?? []) as any[], authors: (a.data ?? []) as any[], allTags: (t.data ?? []).map((x: any) => x.name), role: me.role!, siteHost: base.replace(/^https?:\/\//, "") };
}
