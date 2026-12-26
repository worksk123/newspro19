import { notFound } from "next/navigation";
import { ArticleEditor } from "@/components/admin/ArticleEditor";
import { when } from "@/components/admin/bits";
import { can, staffPage } from "@/lib/auth";
import { editorData } from "@/lib/editor-data";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Edit Article" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await staffPage(), { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await userDb(), { data: a } = await db.from("articles").select("*").eq("id", id).maybeSingle();
  // Live stories are readable by anyone, so ownership is checked again for authors.
  if (!a) notFound();
  if (!can(me, "editor") && a.created_by !== me.id) { const { data: own } = await db.from("authors").select("id").eq("user_id", me.id).maybeSingle(); if (!own || own.id !== a.author_id) notFound(); }
  const [data, { data: links }, { data: revs }, { settings: s }] = await Promise.all([editorData(me), db.from("article_tags").select("tag_id").eq("article_id", id), db.from("article_revisions").select("id,title,subtitle,excerpt,content,status,created_by,created_at").eq("article_id", id).order("created_at", { ascending: false }).limit(15), getSite()]);
  const ids = (links ?? []).map((l: any) => l.tag_id), people = [...new Set((revs ?? []).map((r: any) => r.created_by).filter(Boolean))];
  const [{ data: tags }, { data: names }] = await Promise.all([ids.length ? db.from("tags").select("name").in("id", ids) : { data: [] }, people.length ? db.from("profiles").select("id,full_name").in("id", people as string[]) : { data: [] }]);
  const { title, subtitle, slug, excerpt, content, featured_image, image_alt, image_caption, gallery, category_id, subcategory_id, author_id, source_name, source_url, seo_title, seo_description, focus_keyword, canonical_url, is_featured, is_breaking, is_editors_pick, published_at } = a;
  return <ArticleEditor key={id} {...data} tags={(tags ?? []).map((t: any) => t.name)} meta={{ id, version: a.version, status: a.status, updated_at: a.updated_at }} revisions={(revs ?? []).map((r: any) => ({ ...r, when: when(r.created_at, s.general.timezone), by: (names as any[])?.find((n) => n.id === r.created_by)?.full_name ?? "" }))}
    initial={{ title, subtitle, slug, excerpt, content, featured_image, image_alt, image_caption, gallery, category_id, subcategory_id, author_id, source_name, source_url, seo_title, seo_description, focus_keyword, canonical_url, is_featured, is_breaking, is_editors_pick, published_at }} />;
}
