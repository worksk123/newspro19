import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Rich } from "@/components/Rich";
import { docText, param } from "@/lib/format";
import { getSite } from "@/lib/site";
import { publicDb } from "@/lib/supabase";
type P = { params: Promise<{ slug: string }> };
const load = cache(async (slug: string) => (await publicDb().from("pages").select("title,slug,content,seo_title,seo_description").eq("slug", slug).eq("is_published", true).maybeSingle()).data);
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = await load(param((await params).slug)); return p ? { title: p.seo_title || p.title, description: p.seo_description || docText(p.content).slice(0, 155), alternates: { canonical: `/${p.slug}` } } : { title: "Page not found" }; }
export default async function Page({ params }: P) {
  const p = await load(param((await params).slug)); if (!p) notFound();
  const { settings: s } = await getSite();
  return <article className="wrap pt-10"><h1 className="mb-6 border-b border-ink pb-5 text-[2.6rem] font-extrabold !leading-[1.15] sm:text-[3.4rem]">{p.title}</h1><div className="max-w-[43rem]"><Rich doc={p.content} />{p.slug === "contact-us" && s.general.email ? <p className="mt-8 text-[1.15rem]">Email: <a className="font-semibold text-link underline" href={`mailto:${s.general.email}`}>{s.general.email}</a></p> : null}</div></article>;
}
