import { getSite, siteUrl } from "@/lib/site";
import { publicDb } from "@/lib/supabase";
import { xml } from "@/lib/seo";
export async function GET() {
  const { settings: s } = await getSite(), base = await siteUrl(s);
  const { data } = await publicDb().from("article_cards").select("slug,title,excerpt,published_at,category_name").order("published_at", { ascending: false }).limit(40);
  const items = (data ?? []).map((a) => { const u = xml(encodeURI(`${base}/news/${a.slug}`)); return `<item><title>${xml(a.title)}</title><link>${u}</link><guid isPermaLink="true">${u}</guid><description>${xml(a.excerpt)}</description>${a.category_name ? `<category>${xml(a.category_name)}</category>` : ""}<pubDate>${new Date(a.published_at).toUTCString()}</pubDate></item>`; }).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${xml(s.general.name)}</title><link>${base}</link><description>${xml(s.general.description)}</description>${items}</channel></rss>`, { headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=300" } });
}
