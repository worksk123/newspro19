import { getSite, siteUrl } from "@/lib/site";
import { publicDb } from "@/lib/supabase";
import { xml } from "@/lib/seo";
// Google News reads articles from the last two days.
export async function GET() {
  const { settings: s } = await getSite(), base = await siteUrl(s), since = new Date(Date.now() - 2 * 864e5).toISOString();
  const { data } = await publicDb().from("article_cards").select("slug,title,published_at").gte("published_at", since).order("published_at", { ascending: false }).limit(1000);
  const body = (data ?? []).map((a) => `<url><loc>${xml(encodeURI(`${base}/news/${a.slug}`))}</loc><news:news><news:publication><news:name>${xml(s.general.name)}</news:name><news:language>${xml(s.general.language || "en")}</news:language></news:publication><news:publication_date>${new Date(a.published_at).toISOString()}</news:publication_date><news:title>${xml(a.title)}</news:title></news:news></url>`).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${body}</urlset>`, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=300" } });
}
