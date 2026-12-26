import type { Metadata } from "next";
import Link from "next/link";
import { FrontPage, SectionBody, SectionHead, Wire } from "@/components/site/cards";
import { NewsletterForm } from "@/components/site/client";
import { getHome, getSite, siteUrl } from "@/lib/site";
import { json, organization } from "@/lib/seo";
import { publicDb, supabaseEnv } from "@/lib/supabase";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [site, all] = await Promise.all([getSite(), getHome()]), { settings: s } = site, tz = s.general.timezone, base = await siteUrl(s), env = supabaseEnv();
  // Lists based on reading figures wait until there are enough stories to be worth ranking.
  const enough = (x: (typeof all)[number]) => x.articles.length >= (["trending", "popular", "most_read"].includes(x.kind) ? 3 : 1);
  const sections = all.filter((x) => x.kind === "newsletter" || enough(x)), stories = sections.filter((x) => x.articles.length);
  // The lead stories and the latest list share the first screen when they are next to each other.
  const paired = stories[0]?.kind === "featured" && sections[1]?.kind === "latest" && sections[1].layout === "list";
  const sectionsList = stories.length ? [] : (await publicDb().from("categories").select("name,slug,description").eq("is_active", true).is("parent_id", null).order("sort_order")).data ?? [];
  const firstId = stories[0]?.id;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={json({ "@context": "https://schema.org", "@graph": [organization(s, base), { "@type": "WebSite", url: base, name: s.general.name, publisher: { "@id": base + "/#org" }, potentialAction: { "@type": "SearchAction", target: `${base}/search?q={q}`, "query-input": "required name=q" } }] })} />
      <h1 className="sr-only">{s.general.name}{s.general.tagline ? `: ${s.general.tagline}` : ""}</h1>
      {!stories.length ? (
        <>
          <div className="band"><div className="wrap py-14 lg:py-24"><h2 className="max-w-4xl text-[2.5rem] font-extrabold !leading-[1.12] tracking-[-.015em] sm:text-[4.4rem]">The first edition is on its way.</h2><p className="mt-5 max-w-xl text-[1.2rem] text-muted">Stories appear here as soon as the newsroom publishes them.</p></div></div>
          <section className="wrap pt-14"><SectionHead>What we will cover</SectionHead><ul className="grid grid-cols-2 gap-x-5 sm:gap-x-8 lg:grid-cols-4">{sectionsList.map((c) => <li key={c.slug} className="border-b border-line"><Link href={`/category/${c.slug}`} className="block h-full py-3.5 sm:py-5"><h3 className="text-[1.08rem] sm:text-[1.25rem]"><span className="hl">{c.name}</span></h3>{c.description ? <p className="mt-1 text-muted max-sm:hidden">{c.description}</p> : null}</Link></li>)}</ul></section>
        </>
      ) : null}
      <div className="grid gap-14 pt-8">
        {paired ? (
          <div className="wrap grid gap-10 lg:grid-cols-12">
            <section aria-label={sections[0].heading} className="lg:col-span-9">{sections[0].layout === "lead" ? <FrontPage items={sections[0].articles} tz={tz} /> : <SectionBody s={sections[0]} tz={tz} first />}</section>
            <section className="border-line lg:col-span-3 lg:border-l lg:pl-7"><h2 className="rule mb-5 text-[1.35rem] font-extrabold">{sections[1].heading}</h2><Wire items={sections[1].articles} tz={tz} /><Link href="/latest" className="font-semibold text-link hover:underline">All latest news</Link></section>
          </div>
        ) : null}
        {sections.slice(paired ? 2 : 0).map((x) => x.kind === "newsletter" ? (
          <section key={x.id} className="bg-primary text-on-primary last:-mb-16"><div className="wrap grid items-center gap-x-12 gap-y-5 py-12 md:grid-cols-2"><div><h2 className="text-[1.7rem] font-extrabold">{x.heading}</h2><p className="mt-1 opacity-90">Unsubscribe whenever you like.</p></div><NewsletterForm url={env.url} apiKey={env.key} /></div></section>
        ) : (
          <section key={x.id} className={x.kind === "editors_picks" ? "band py-12" : x.kind === "most_read" ? "tint py-12" : ""}><div className="wrap"><SectionHead more={x.category ? { href: `/category/${x.category.slug}`, label: `More ${x.category.name}` } : x.kind === "latest" ? { href: "/latest", label: "All latest news" } : null}>{x.heading || x.category?.name}</SectionHead>{x.kind === "featured" && x.layout === "lead" ? <FrontPage items={x.articles} tz={tz} /> : <SectionBody s={x} tz={tz} first={x.id === firstId} />}</div></section>
        ))}
      </div>
    </>
  );
}
