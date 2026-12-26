import type { Metadata } from "next";
import { Listing, pageNo } from "@/components/site/Listing";
import { getSite, searchArticles } from "@/lib/site";
export const metadata: Metadata = { title: "Latest news", alternates: { canonical: "/latest" } };
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = pageNo((await searchParams).page), [{ settings: s }, r] = await Promise.all([getSite(), searchArticles({ sort: "newest", page })]);
  return <div className="wrap pt-10"><h1 className="mb-8 text-[2.2rem] font-extrabold">Latest news</h1><Listing {...r} page={page} size={12} tz={s.general.timezone} path="/latest" empty="No articles are published yet." /></div>;
}
