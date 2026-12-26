"use server";
import { z } from "zod";
import { say, staffAction } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { userDb } from "@/lib/supabase";
import { forgetSite, mergeSettings } from "@/lib/site";
import { fontPairs } from "@/lib/theme";
import type { Media, Result, Role } from "@/lib/types";

const uuid = z.string().uuid(), nid = uuid.nullable(), txt = (n: number) => z.string().trim().max(n, `Keep this under ${n} characters.`);
const link = z.string().trim().max(600).refine((v) => !v || /^https?:\/\/[^\s"<>]+$/.test(v), "Enter a full link that starts with https://");
const image = z.string().max(600).nullable().transform((v) => v || null).refine((v) => !v || /^(https?:\/\/|\/)[^\s"<>\\]+$/.test(v), "Choose an image from the library.");
const doc = z.object({ type: z.literal("doc"), content: z.array(z.any()).optional() }).passthrough().refine((v) => JSON.stringify(v).length < 1_500_000, "The text is too long to save.");
const slug = z.string().transform(slugify).refine((v) => v.length > 0, "Enter a web address.");

async function run<T>(min: Role, fn: (db: Awaited<ReturnType<typeof userDb>>, me: { id: string; role: Role }) => Promise<T>): Promise<Result<T>> {
  try { const me = await staffAction(min); const data = await fn(await userDb(), me); forgetSite(); return { ok: true, data }; }
  catch (e: any) { return { ok: false, error: e instanceof z.ZodError ? e.issues[0].message : say(e) }; }
}
const check = <T,>(r: { data: T; error: any }) => { if (r.error) throw r.error; return r.data; };

// Simple records -----------------------------------------------------------------
const tables = {
  categories: { min: "editor", schema: z.object({ parent_id: nid, name: txt(80).min(1, "Enter a name."), slug, description: txt(500), image_url: image, seo_title: txt(200), seo_description: txt(400), is_active: z.boolean(), sort_order: z.number().int() }) },
  tags: { min: "editor", schema: z.object({ name: txt(60).min(1, "Enter a name."), slug }) },
  authors: { min: "editor", schema: z.object({ user_id: nid, name: txt(120).min(1, "Enter a name."), slug, designation: txt(120), bio: txt(1500), photo_url: image, twitter_url: link, linkedin_url: link, is_active: z.boolean() }) },
  pages: { min: "editor", schema: z.object({ title: txt(200).min(1, "Enter a title."), slug, content: doc, is_published: z.boolean(), seo_title: txt(200), seo_description: txt(400) }) },
  navigation_items: { min: "super_admin", schema: z.object({ location: z.enum(["header", "footer"]), group_label: txt(60), label: txt(80).min(1, "Enter a label."), kind: z.enum(["page", "category", "url"]), page_id: nid, category_id: nid, url: z.string().trim().nullable().transform((v) => v || null).refine((v) => !v || /^(\/(?!\/)|https?:\/\/|mailto:)[^\s"<>]*$/.test(v), "Enter a path like /latest or a link that starts with https://"), is_active: z.boolean(), sort_order: z.number().int() }) },
  homepage_sections: { min: "editor", schema: z.object({ kind: z.enum(["featured", "latest", "trending", "editors_picks", "category", "popular", "most_read", "newsletter"]), heading: txt(120), layout: z.enum(["lead", "grid", "list", "split", "ranked"]), article_limit: z.number().int().min(1).max(20), category_id: nid, article_ids: z.array(uuid).max(20), is_enabled: z.boolean(), sort_order: z.number().int() }) },
  media: { min: "author", schema: z.object({ alt_text: txt(300), caption: txt(500) }) },
} as const;
type Table = keyof typeof tables;

export async function saveRow(table: Table, id: string | null, values: Record<string, unknown>): Promise<Result<{ id: string }>> {
  const t = tables[table]; if (!t) return { ok: false, error: "Unknown record." };
  return run<any>(t.min as Role, async (db) => {
    if (id) {
      const v = (t.schema as z.ZodObject<any>).partial().parse(values);
      const row = check(await db.from(table).update(v).eq("id", uuid.parse(id)).select("id").maybeSingle());
      if (!row) throw new Error("This was removed, or your role does not allow changing it."); return row as { id: string };
    }
    if (table === "media") throw new Error("Upload images from the Media Library.");
    return check(await db.from(table).insert((t.schema as z.ZodObject<any>).parse(values)).select("id").single());
  });
}
export async function deleteRow(table: Table, id: string): Promise<Result> {
  const t = tables[table]; if (!t) return { ok: false, error: "Unknown record." };
  return run<any>(t.min as Role, async (db) => {
    const row: any = check(await db.from(table).delete().eq("id", uuid.parse(id)).select("*").maybeSingle());
    if (!row) throw new Error("This was already removed, or your role does not allow deleting it.");
    if (table === "media") await db.storage.from("media").remove([row.path, ...[400, 800].map((w) => row.path.replace(/\.(webp|jpg)$/, `-w${w}.$1`))]);
  });
}
export async function reorder(table: "categories" | "navigation_items" | "homepage_sections", ids: string[]): Promise<Result> {
  if (!["categories", "navigation_items", "homepage_sections"].includes(table)) return { ok: false, error: "Unknown record." };
  return run(tables[table].min as Role, async (db) => { const r = await Promise.all(z.array(uuid).max(300).parse(ids).map((id, i) => db.from(table).update({ sort_order: i + 1 }).eq("id", id))); r.forEach((x) => { if (x.error) throw x.error; }); });
}

// Settings -------------------------------------------------------------------------
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colours look like #C1121F."), img = z.string().max(600).refine((v) => !v || /^(https?:\/\/|\/)[^\s"<>\\]+$/.test(v), "Choose an image from the library.");
const settings = {
  general: z.object({ name: txt(60).min(1, "Enter the website name."), tagline: txt(120), description: txt(400), logo: img, logoDark: img, favicon: img, email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address.")]), timezone: z.string().refine((v) => { try { new Intl.DateTimeFormat("en", { timeZone: v }); return true; } catch { return false; } }, "Choose a time zone such as Asia/Kolkata."), language: z.enum(["en", "hi"]), social: z.record(z.string().max(20), link) }),
  header: z.object({ layout: z.enum(["standard", "centered", "compact"]), showBreaking: z.boolean(), showUtilityBar: z.boolean(), showCategoryBar: z.boolean(), sticky: z.boolean(), breakingLabel: txt(20) }),
  footer: z.object({ logo: img, description: txt(400), copyright: txt(200), showNavigation: z.boolean(), showSocial: z.boolean(), showNewsletter: z.boolean() }),
  theme: z.object({ primary: color, secondary: color, accent: color, background: color, fonts: z.string().refine((v) => v in fontPairs, "Choose a font pair."), layout: z.enum(["wide", "standard", "boxed"]), defaultMode: z.enum(["light", "dark", "system"]), allowToggle: z.boolean() }),
  seo: z.object({ siteUrl: link, titleSuffix: txt(60), defaultDescription: txt(300), ogImage: img, twitterHandle: txt(40), indexing: z.boolean(), googleVerification: txt(120) }),
};
export async function saveSettings(key: keyof typeof settings, value: unknown): Promise<Result> {
  if (!settings[key]) return { ok: false, error: "Unknown setting." };
  return run("super_admin", async (db, me) => {
    const now = check(await db.from("website_settings").select("value").eq("key", key).single()) as any;
    const merged = settings[key].parse({ ...mergeSettings({ [key]: now.value } as any)[key], ...(value as object) });
    check(await db.from("website_settings").update({ value: merged, updated_by: me.id, updated_at: new Date().toISOString() }).eq("key", key).select("key").single());
  });
}

// Articles ---------------------------------------------------------------------------
const article = z.object({
  title: txt(300), subtitle: txt(500), slug: z.string().max(300), excerpt: txt(1000), content: doc, featured_image: image, image_alt: txt(300), image_caption: txt(500),
  gallery: z.array(z.object({ src: z.string().url().max(600), alt: txt(300), caption: txt(500) })).max(30), category_id: nid, subcategory_id: nid, author_id: nid,
  source_name: txt(200), source_url: link, seo_title: txt(200), seo_description: txt(400), focus_keyword: txt(100), canonical_url: link,
  is_featured: z.boolean(), is_breaking: z.boolean(), is_editors_pick: z.boolean(), published_at: z.string().datetime({ offset: true }).nullable(),
});
export type ArticleInput = z.input<typeof article>;
export type Intent = "save" | "publish" | "schedule" | "unpublish" | "review" | "trash" | "restore";
export type Saved = { id: string; slug: string; status: string; version: number; published_at: string | null; updated_at: string };
const cols = "id,slug,status,version,published_at,updated_at";

export async function saveArticle(id: string | null, version: number | null, input: ArticleInput, tags: string[], intent: Intent): Promise<Result<Saved>> {
  return run("author", async (db, me) => {
    const v = article.parse(input), editor = me.role !== "author";
    if (!editor && ["publish", "schedule", "unpublish"].includes(intent)) throw new Error("Your role does not allow publishing. Submit the article for review.");
    const row: Record<string, unknown> = { ...v, slug: slugify(v.slug) || slugify(v.title) || `story-${Date.now().toString(36)}` };
    if (intent === "publish") { row.status = "published"; row.published_at = v.published_at && +new Date(v.published_at) < Date.now() ? v.published_at : new Date().toISOString(); }
    if (intent === "schedule") { if (!v.published_at || +new Date(v.published_at) <= Date.now()) throw new Error("Choose a future date and time."); row.status = "scheduled"; }
    if (intent === "unpublish" || intent === "restore") row.status = "draft";
    if (intent === "review" || intent === "trash") row.status = intent;
    if ((intent === "publish" || intent === "schedule") && !v.category_id) throw new Error("Choose a category before publishing.");
    let out: Saved;
    if (id) {
      const r = check(await db.from("articles").update(row).eq("id", uuid.parse(id)).eq("version", version ?? 0).select(cols).maybeSingle());
      if (!r) {
        const now = check(await db.from("articles").select("version,status").eq("id", id).maybeSingle());
        throw new Error(!now ? "This article was deleted, or it is not yours to edit." : now.version !== version ? "Someone else changed this article while you were editing. Copy your text, then reload the page." : "Your role does not allow editing this article now.");
      }
      out = r as Saved;
    } else out = check(await db.from("articles").insert(row).select(cols).single()) as Saved;
    const names = [...new Set(tags.map((t) => t.trim().slice(0, 60)).filter((t) => slugify(t)))].slice(0, 20);
    check(await db.rpc("set_article_tags", { p_article: out.id, p_names: names, p_slugs: names.map(slugify) }));
    return out;
  });
}
export async function bulkArticles(ids: string[], op: "publish" | "unpublish" | "trash" | "restore" | "delete" | "category", value?: string): Promise<Result<{ done: number; skipped: number }>> {
  return run(op === "trash" || op === "restore" ? "author" : "editor", async (db) => {
    const list = z.array(uuid).min(1, "Select at least one article.").max(100).parse(ids); let r;
    if (op === "delete") r = await db.from("articles").delete().in("id", list).eq("status", "trash").select("id");
    else if (op === "category") r = await db.from("articles").update({ category_id: uuid.parse(value), subcategory_id: null }).in("id", list).select("id");
    else if (op === "trash") r = await db.from("articles").update({ status: "trash" }).in("id", list).neq("status", "trash").select("id");
    else if (op === "restore") r = await db.from("articles").update({ status: "draft" }).in("id", list).eq("status", "trash").select("id");
    else if (op === "unpublish") r = await db.from("articles").update({ status: "draft" }).in("id", list).in("status", ["published", "scheduled"]).select("id");
    else r = await db.from("articles").update({ status: "published", published_at: new Date().toISOString() }).in("id", list).in("status", ["draft", "review", "scheduled"]).not("category_id", "is", null).neq("title", "").select("id");
    const done = check(r)?.length ?? 0;
    if (!done) throw new Error(op === "publish" ? "Nothing was published. Each article needs a headline and a category." : "Nothing changed. Your role may not allow this for the selected articles.");
    return { done, skipped: list.length - done };
  });
}
export async function findArticles(q: string): Promise<{ id: string; title: string }[]> {
  await staffAction("editor");
  const { data } = await (await userDb()).from("article_cards").select("id,title").ilike("title", `%${q.replace(/[%_\\]/g, " ").slice(0, 80)}%`).order("published_at", { ascending: false }).limit(8);
  return (data ?? []) as any;
}
export async function listMedia(q: string, page: number): Promise<{ items: Media[]; total: number }> {
  await staffAction();
  let r = (await userDb()).from("media").select("*", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * 24, page * 24 - 1);
  const s = q.replace(/[%_\\,()"]/g, " ").trim(); if (s) r = r.or(`file_name.ilike."%${s}%",alt_text.ilike."%${s}%",caption.ilike."%${s}%"`);
  const { data, count } = await r; return { items: (data ?? []) as Media[], total: count ?? 0 };
}

// People ------------------------------------------------------------------------------
export async function setRole(user: string, role: Role | null): Promise<Result> { return run("super_admin", async (db) => { check(await db.rpc("set_user_role", { p_user: uuid.parse(user), p_role: z.enum(["super_admin", "editor", "author"]).nullable().parse(role) })); }); }
export async function setStatus(user: string, status: "active" | "blocked"): Promise<Result> { return run("super_admin", async (db) => { check(await db.rpc("set_user_status", { p_user: uuid.parse(user), p_status: z.enum(["active", "blocked"]).parse(status) })); }); }
export async function markRead(): Promise<Result> { return run("author", async (db, me) => { check(await db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", me.id).is("read_at", null)); }); }
export async function deleteSubscriber(id: string): Promise<Result> { return run("super_admin", async (db) => { check(await db.from("newsletter_subscribers").delete().eq("id", uuid.parse(id))); }); }
