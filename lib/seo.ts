import type { Article, Settings } from "./types";
export const json = (o: unknown) => ({ __html: JSON.stringify(o).replace(/</g, "\\u003c") });
export const xml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
export function organization(s: Settings, base: string) {
  return { "@type": "NewsMediaOrganization", "@id": base + "/#org", name: s.general.name, url: base, logo: { "@type": "ImageObject", url: s.general.logo || base + "/icon.svg" }, sameAs: Object.values(s.general.social).filter((v) => /^https?:/.test(v)) };
}
export const crumbs = (base: string, list: [string, string][]) => ({ "@type": "BreadcrumbList", itemListElement: list.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: base + path })) });
export function newsArticle(a: Article, s: Settings, base: string) {
  return {
    "@type": "NewsArticle", mainEntityOfPage: `${base}/news/${a.slug}`, headline: a.title.slice(0, 110), description: a.seo_description || a.excerpt || a.subtitle || undefined, image: a.featured_image ? [a.featured_image] : undefined,
    datePublished: a.published_at, dateModified: a.updated_at, author: a.author ? [{ "@type": "Person", name: a.author.name, url: `${base}/author/${a.author.slug}` }] : [{ "@id": base + "/#org" }],
    publisher: { "@id": base + "/#org" }, articleSection: a.category_name ?? undefined, keywords: a.tags.map((t) => t.name).join(", ") || undefined, isAccessibleForFree: true,
  };
}
