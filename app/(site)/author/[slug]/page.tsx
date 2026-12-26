import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Listing, pageNo } from "@/components/site/Listing";
import { param, safeUrl } from "@/lib/format";
import { json } from "@/lib/seo";
import { getSite, searchArticles, siteUrl } from "@/lib/site";
import { publicDb } from "@/lib/supabase";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };
const load = cache(async (slug: string) => (await publicDb().from("authors").select("name,slug,designation,bio,photo_url,twitter_url,linkedin_url").eq("slug", slug).maybeSingle()).data);
export async function generateMetadata({ params }: P): Promise<Metadata> { const a = await load(param((await params).slug)); return a ? { title: a.name, description: a.bio || `Articles by ${a.name}`, alternates: { canonical: `/author/${a.slug}` } } : { title: "Author not found" }; }
export default async function Page({ params, searchParams }: P) {
  const a = await load(param((await params).slug)); if (!a) notFound();
  const page = pageNo((await searchParams).page), [{ settings: s }, r] = await Promise.all([getSite(), searchArticles({ author: a.slug, sort: "newest", page })]), base = await siteUrl(s), links = [["X", a.twitter_url], ["LinkedIn", a.linkedin_url]].filter((l) => safeUrl(l[1]));
  return (
    <div className="wrap pt-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={json({ "@context": "https://schema.org", "@type": "ProfilePage", mainEntity: { "@type": "Person", name: a.name, jobTitle: a.designation || undefined, url: `${base}/author/${a.slug}`, image: a.photo_url || undefined } })} />
      <header className="mb-10 flex flex-wrap items-center gap-6 border-b-4 border-link pb-8">
        {a.photo_url ? <img src={a.photo_url} alt={a.name} className="size-28 rounded-full object-cover" /> : null}
        <div className="max-w-2xl flex-1 basis-72"><h1 className="text-[2.2rem] font-extrabold">{a.name}</h1>{a.designation ? <p className="font-semibold text-link">{a.designation}</p> : null}{a.bio ? <p className="mt-2 text-[1.08rem] text-muted">{a.bio}</p> : null}{links.length ? <p className="mt-3 flex gap-5">{links.map(([n, h]) => <a key={n} href={h} rel="noopener" target="_blank" className="text-link underline">{n}</a>)}</p> : null}</div>
      </header>
      <Listing {...r} page={page} size={12} tz={s.general.timezone} path={`/author/${a.slug}`} empty={`${a.name} has no published stories yet.`} />
    </div>
  );
}
