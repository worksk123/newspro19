import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Listing, pageNo } from "@/components/site/Listing";
import { param } from "@/lib/format";
import { getSite, searchArticles } from "@/lib/site";
import { publicDb } from "@/lib/supabase";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };
const load = cache(async (slug: string) => (await publicDb().from("tags").select("name,slug").eq("slug", slug).maybeSingle()).data);
export async function generateMetadata({ params }: P): Promise<Metadata> { const t = await load(param((await params).slug)); return t ? { title: `${t.name}: news and updates`, description: `Every story about ${t.name}.`, alternates: { canonical: `/tag/${t.slug}` } } : { title: "Tag not found" }; }
export default async function Page({ params, searchParams }: P) {
  const t = await load(param((await params).slug)); if (!t) notFound();
  const page = pageNo((await searchParams).page), [{ settings: s }, r] = await Promise.all([getSite(), searchArticles({ tag: t.slug, sort: "newest", page })]);
  return <div className="wrap pt-10"><h1 className="mb-9 border-b border-ink pb-7 text-[2.8rem] font-extrabold !leading-[1.15] tracking-[-.015em] sm:text-[3.6rem]">{t.name}</h1><Listing {...r} page={page} size={12} tz={s.general.timezone} path={`/tag/${t.slug}`} empty="No published stories use this tag yet." /></div>;
}
