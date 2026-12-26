import { notFound } from "next/navigation";
import { ArticleView } from "@/components/site/ArticleView";
import { Footer, Header } from "@/components/site/chrome";
import { staffPage } from "@/lib/auth";
import { getSite } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Preview", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await staffPage(); const { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = await userDb(), [{ data: a }, { data: links }, site] = await Promise.all([db.from("articles").select("*").eq("id", id).maybeSingle(), db.from("article_tags").select("tag_id").eq("article_id", id), getSite()]); if (!a) notFound();
  const ids = (links ?? []).map((l: any) => l.tag_id);
  const [{ data: cat }, { data: sub }, { data: author }, { data: tags }] = await Promise.all([db.from("categories").select("name,slug").eq("id", a.category_id ?? id).maybeSingle(), db.from("categories").select("name,slug").eq("id", a.subcategory_id ?? id).maybeSingle(), db.from("authors").select("name,slug,designation,bio,photo_url").eq("id", a.author_id ?? id).maybeSingle(), ids.length ? db.from("tags").select("name,slug").in("id", ids) : { data: [] }]);
  const full = { ...a, title: a.title || "Untitled", published_at: a.published_at ?? new Date().toISOString(), category_name: cat?.name ?? null, category_slug: cat?.slug ?? null, subcategory: sub, author, tags: tags ?? [], prev: null, next: null, related: [], popular: [], latest: [] } as any;
  return <div className="site bg-bg"><p className="sticky top-0 z-50 bg-accent px-4 py-2 text-center font-semibold text-on-accent">Preview. Status: {a.status}.</p><Header site={{ ...site, settings: { ...site.settings, header: { ...site.settings.header, sticky: false } } }} /><main id="main"><ArticleView a={full} settings={site.settings} url="" preview /></main><Footer site={site} /></div>;
}
