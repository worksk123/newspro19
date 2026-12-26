import { getSite, siteUrl } from "@/lib/site";
import { publicDb } from "@/lib/supabase";
import { xml } from "@/lib/seo";
// Lists every section, page and author plus articles, 1,000 per database request up to 20,000.
export async function GET() {
  const site = await getSite(), base = await siteUrl(site.settings), db = publicDb(), out: string[] = [];
  const add = (p: string, d?: string) => out.push(`<url><loc>${xml(encodeURI(base + p))}</loc>${d ? `<lastmod>${new Date(d).toISOString()}</lastmod>` : ""}</url>`);
  add("/"); add("/latest"); site.categories.forEach((c) => add(`/category/${c.slug}`));
  const [pages, authors] = await Promise.all([db.from("pages").select("slug,updated_at").eq("is_published", true), db.from("authors").select("slug").eq("is_active", true).limit(1000)]);
  pages.data?.forEach((p) => add(`/${p.slug}`, p.updated_at)); authors.data?.forEach((a) => add(`/author/${a.slug}`));
  for (let i = 0; i < 20; i++) { const { data } = await db.from("article_cards").select("slug,updated_at").order("published_at", { ascending: false }).range(i * 1000, i * 1000 + 999); data?.forEach((a) => add(`/news/${a.slug}`, a.updated_at)); if (!data || data.length < 1000) break; }
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${out.join("")}</urlset>`, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=600" } });
}
