import Link from "next/link";
import type { Article, Settings } from "@/lib/types";
import { fmtDate, imageInfo, safeUrl } from "@/lib/format";
import { Rich } from "@/components/Rich";
import { Ranked, StoryCard, Wire } from "./cards";
import { ArticleTools } from "./client";

export function ArticleView({ a, settings, url, preview }: { a: Article; settings: Settings; url: string; preview?: boolean }) {
  const tz = settings.general.timezone, edited = +new Date(a.updated_at) - +new Date(a.published_at) > 5 * 60000, img = a.featured_image ? imageInfo(a.featured_image) : null, source = safeUrl(a.source_url);
  const ranked = a.popular.length >= 3, side = ranked ? a.popular.slice(0, 5) : a.latest;
  return (
    <>
      {preview ? null : <div aria-hidden className="progress no-print" />}
      <article className="story wrap pt-7">
        <nav aria-label="Breadcrumb" className="text-[.92rem] text-muted"><ol className="flex flex-wrap gap-x-2">
          <li><Link href="/" className="hover:underline">Home</Link></li>
          {a.category_slug ? <li>/ <Link href={`/category/${a.category_slug}`} className="font-semibold text-link hover:underline">{a.category_name}</Link></li> : null}
          {a.subcategory ? <li>/ <Link href={`/category/${a.subcategory.slug}`} className="hover:underline">{a.subcategory.name}</Link></li> : null}
        </ol></nav>
        <header className="mt-5 max-w-[66rem]">
          <h1 className="text-[2rem] font-extrabold !leading-[1.2] tracking-[-.012em] sm:text-[3.35rem]">{a.title}</h1>
          {a.subtitle || a.excerpt ? <p className="mt-5 max-w-[50rem] text-[1.2rem] leading-relaxed text-muted sm:text-[1.4rem]">{a.subtitle || a.excerpt}</p> : null}
        </header>
        <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4 border-y border-line py-4">
          <div className="flex items-center gap-3">
            {a.author?.photo_url ? <img src={a.author.photo_url} alt="" className="size-12 rounded-full object-cover" /> : null}
            <div>
              {a.author ? <p>By <Link href={`/author/${a.author.slug}`} className="font-semibold text-link hover:underline">{a.author.name}</Link>{a.author.designation ? <span className="text-muted">, {a.author.designation}</span> : null}</p> : null}
              <p className="text-[.92rem] text-muted">Published <time dateTime={a.published_at}>{fmtDate(a.published_at, tz, true)}</time>{edited ? <>. Updated <time dateTime={a.updated_at}>{fmtDate(a.updated_at, tz, true)}</time></> : null}. {a.reading_minutes} min read.</p>
            </div>
          </div>
          {preview ? null : <div className="lg:ml-auto"><ArticleTools id={a.id} title={a.title} url={url} /></div>}
        </div>
        {a.featured_image ? <figure className="mt-8"><img src={a.featured_image} srcSet={img?.srcSet} sizes="(min-width: 1360px) 1320px, 100vw" width={img?.width} height={img?.height} alt={a.image_alt} fetchPriority="high" className="max-h-[42rem] w-full bg-surface object-cover" />{a.image_caption ? <figcaption className="caption">{a.image_caption}</figcaption> : null}</figure> : null}
        <div className="mt-10 grid gap-12 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <div className="mx-auto max-w-[42rem]">
              <Rich doc={a.content} />
              {a.gallery.length ? <section aria-label="More images" className="mt-10 grid gap-6 sm:grid-cols-2">{a.gallery.map((g) => { const i = imageInfo(g.src); return <figure key={g.src}><img src={g.src} srcSet={i.srcSet} sizes="(min-width:640px) 340px, 100vw" width={i.width} height={i.height} alt={g.alt} loading="lazy" className="w-full bg-surface" />{g.caption ? <figcaption className="caption">{g.caption}</figcaption> : null}</figure>; })}</section> : null}
              {a.source_name ? <p className="mt-8 text-muted">Source: {source ? <a href={source} rel="noopener" target="_blank" className="text-link underline">{a.source_name}</a> : a.source_name}</p> : null}
              {a.tags.length ? <ul aria-label="Tags" className="mt-8 flex flex-wrap gap-2">{a.tags.map((t) => <li key={t.slug}><Link href={`/tag/${t.slug}`} className="block border border-line px-3 py-1 text-[.95rem] hover:border-link hover:text-link">{t.name}</Link></li>)}</ul> : null}
              {a.author?.bio ? <aside className="mt-10 bg-surface p-6"><h2 className="text-[1.1rem]">About {a.author.name}</h2><p className="mt-2 text-muted">{a.author.bio}</p></aside> : null}
              {a.prev || a.next ? <nav aria-label="More articles" className="mt-10 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
                <div>{a.prev ? <><p className="text-[.92rem] text-muted">Previous</p><Link rel="prev" href={`/news/${a.prev.slug}`} className="font-head font-bold"><span className="hl">{a.prev.title}</span></Link></> : null}</div>
                <div className="sm:text-right">{a.next ? <><p className="text-[.92rem] text-muted">Next</p><Link rel="next" href={`/news/${a.next.slug}`} className="font-head font-bold"><span className="hl">{a.next.title}</span></Link></> : null}</div>
              </nav> : null}
            </div>
          </div>
          {side.length ? <aside className="no-print lg:col-span-4"><div className="rule lg:sticky lg:top-24"><h2 className="mb-5 text-[1.25rem] font-extrabold">{ranked ? "Popular this week" : "Latest news"}</h2>{ranked ? <Ranked items={side} cols="" /> : <Wire items={side} tz={tz} />}</div></aside> : null}
        </div>
      </article>
      {a.related.length ? <section className="no-print wrap mt-16"><h2 className="rule mb-6 text-[1.6rem] font-extrabold">Related news</h2><div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-7 lg:grid-cols-4">{a.related.map((r) => <StoryCard key={r.id} a={r} tz={tz} />)}</div></section> : null}
    </>
  );
}
