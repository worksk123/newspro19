import { ArticleEditor } from "@/components/admin/ArticleEditor";
import { staffPage } from "@/lib/auth";
import { editorData } from "@/lib/editor-data";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Add New Article" };
export default async function Page() {
  const me = await staffPage(), [data, { data: own }] = await Promise.all([editorData(me), (await userDb()).from("authors").select("id").eq("user_id", me.id).maybeSingle()]);
  return <ArticleEditor {...data} tags={[]} revisions={[]} meta={{ id: null, version: null, status: "draft", updated_at: null }} initial={{ title: "", subtitle: "", slug: "", excerpt: "", content: { type: "doc", content: [] }, featured_image: null, image_alt: "", image_caption: "", gallery: [], category_id: null, subcategory_id: null, author_id: own?.id ?? null, source_name: "", source_url: "", seo_title: "", seo_description: "", focus_keyword: "", canonical_url: "", is_featured: false, is_breaking: false, is_editors_pick: false, published_at: null }} />;
}
