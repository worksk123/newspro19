import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Listing, pageNo } from "@/components/site/Listing";
import { param } from "@/lib/format";
import { crumbs, json } from "@/lib/seo";
import { getSite, searchArticles, siteUrl } from "@/lib/site";
import { publicDb } from "@/lib/supabase";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };
const load = cache(async (slug: string) => (await publicDb().from("categories").select("id,parent_id,name,slug,description,image_url,seo_title,seo_description").eq("slug", slug).maybeSingle()).data);
export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const c = await load(param((await params).slug)), p = pageNo((await searchParams).page); if (!c) return { title: "Section not found" };
  return { title: (c.seo_title || `${c.name} news`) + (p > 1 ? `, page ${p}` : ""), description: c.seo_description || c.description, alternates: { canonical: `/category/${c.slug}${p > 1 ? `?page=${p}` : ""}` }, openGraph: { images: c.image_url ? [c.image_url] : undefined } };
}
export default async function Page({ params, searchParams }: P) {
  const c = await load(param((await params).slug)); if (!c) notFound();
  const page = pageNo((await searchParams).page), [site, r] = await Promise.all([getSite(), searchArticles({ category: c.slug, sort: "newest", page })]), base = await siteUrl(site.settings);
  const parent = site.categories.find((x) => x.id === c.parent_id), subs = site.categories.filter((x) => x.parent_id === (parent?.id ?? c.id));
  return (
    <div className="wrap pt-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={json({ "@context": "https://schema.org", ...crumbs(base, [["Home", "/"], ...(parent ? [[parent.name, `/category/${parent.slug}`] as [string, string]] : []), [c.name, `/category/${c.slug}`]]) })} />
      <header className="mb-9 flex items-end justify-between gap-8 border-b border-ink pb-7">
        <div>{parent ? <Link href={`/category/${parent.slug}`} className="font-semibold text-link hover:underline">{parent.name}</Link> : null}<h1 className="text-[2.8rem] font-extrabold !leading-[1.15] tracking-[-.015em] sm:text-[4.2rem]">{c.name}</h1>{c.description ? <p className="mt-1 mt-2 max-w-2xl text-[1.2rem] text-muted">{c.description}</p> : null}</div>
        {c.image_url ? <img src={c.image_url} alt="" className="h-28 w-48 object-cover max-sm:hidden" /> : null}
      </header>
      {subs.length ? <nav aria-label="Subsections" className="scroll-x -mt-3 mb-7 flex gap-2">{subs.map((x) => <Link key={x.id} href={`/category/${x.slug}`} aria-current={x.id === c.id ? "page" : undefined} className={`btn btn-sm ${x.id === c.id ? "btn-primary" : "btn-line"}`}>{x.name}</Link>)}</nav> : null}
      <Listing {...r} page={page} size={12} tz={site.settings.general.timezone} path={`/category/${c.slug}`} empty={`No ${c.name} stories yet. They appear here as soon as they are published.`} />
    </div>
  );
}
