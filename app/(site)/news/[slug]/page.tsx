import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ArticleView } from "@/components/site/ArticleView";
import { ViewBeacon } from "@/components/site/client";
import { param, safeUrl } from "@/lib/format";
import { crumbs, json, newsArticle, organization } from "@/lib/seo";
import { getArticle, getSite, siteUrl } from "@/lib/site";
import { supabaseEnv } from "@/lib/supabase";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = await getArticle(param((await params).slug)); if (!a || a.redirect) return { title: "Article not found" };
  const title = a.seo_title || a.title, description = a.seo_description || a.excerpt || a.subtitle, canonical = safeUrl(a.canonical_url) || `/news/${a.slug}`;
  return {
    title, description, alternates: { canonical }, authors: a.author ? [{ name: a.author.name, url: `/author/${a.author.slug}` }] : undefined, keywords: [a.focus_keyword, ...a.tags.map((t) => t.name)].filter(Boolean),
    openGraph: { type: "article", title, description, url: `/news/${a.slug}`, publishedTime: a.published_at, modifiedTime: a.updated_at, section: a.category_name ?? undefined, tags: a.tags.map((t) => t.name), images: a.featured_image ? [{ url: a.featured_image, alt: a.image_alt }] : undefined },
    twitter: { card: "summary_large_image", title, description, images: a.featured_image ? [a.featured_image] : undefined },
  };
}
export default async function Page({ params }: P) {
  const [a, { settings: s }] = await Promise.all([getArticle(param((await params).slug)), getSite()]);
  if (!a) notFound();
  if (a.redirect) permanentRedirect(`/news/${encodeURIComponent(a.redirect)}`);
  const base = await siteUrl(s), env = supabaseEnv(), path = `/news/${a.slug}`;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={json({ "@context": "https://schema.org", "@graph": [organization(s, base), newsArticle(a, s, base), crumbs(base, [["Home", "/"], ...(a.category_slug ? [[a.category_name!, `/category/${a.category_slug}`] as [string, string]] : []), [a.title, path]])] })} />
      <ArticleView a={a} settings={s} url={base + path} />
      <ViewBeacon id={a.id} url={env.url} apiKey={env.key} />
    </>
  );
}
