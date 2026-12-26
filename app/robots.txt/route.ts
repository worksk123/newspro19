import { getSite, siteUrl } from "@/lib/site";
export async function GET() {
  const { settings: s } = await getSite(), base = await siteUrl(s);
  const body = s.seo.indexing ? `User-agent: *\nDisallow: /admin\nDisallow: /account\nDisallow: /api/\nDisallow: /auth/\n\nSitemap: ${base}/sitemap.xml\nSitemap: ${base}/news-sitemap.xml\n` : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=600" } });
}
