import Link from "next/link";
import type { Card, HomeSection } from "@/lib/types";
import { ago, imageInfo } from "@/lib/format";

export function Pic({ a, sizes, eager, className = "aspect-[3/2]" }: { a: Pick<Card, "featured_image" | "image_alt">; sizes: string; eager?: boolean; className?: string }) {
  if (!a.featured_image) return null;
  const i = imageInfo(a.featured_image);
  return <img src={a.featured_image} srcSet={i.srcSet} sizes={sizes} width={i.width} height={i.height} alt={a.image_alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" className={`w-full bg-surface object-cover ${className}`} />;
}
export function Meta({ a, tz, showCategory = true }: { a: Card; tz: string; showCategory?: boolean }) {
  return (
    <p className="mt-1.5 flex flex-wrap gap-x-3 text-[.88rem] text-muted">
      {showCategory && a.category_slug ? <Link href={`/category/${a.category_slug}`} className="font-semibold text-link hover:underline">{a.category_name}</Link> : null}
      <time dateTime={a.published_at}>{ago(a.published_at, tz)}</time>
    </p>
  );
}
const href = (a: { slug: string }) => `/news/${a.slug}`;

export function StoryCard({ a, tz, h: H = "h3" }: { a: Card; tz: string; h?: "h2" | "h3" }) {
  // A story without a picture becomes a type-only tile, so a row of cards keeps its shape.
  if (!a.featured_image) return (
    <article className="tint flex h-full flex-col p-4 sm:p-5"><Link href={href(a)} className="block flex-1"><H className="text-[1.08rem] sm:text-[1.35rem]"><span className="hl">{a.title}</span></H>{a.excerpt ? <p className="mt-3 line-clamp-4 text-muted max-sm:hidden">{a.excerpt}</p> : null}</Link><Meta a={a} tz={tz} /></article>
  );
  return (
    <article>
      <Link href={href(a)} className="block">
        <Pic a={a} sizes="(min-width: 1024px) 310px, (min-width: 640px) 50vw, 100vw" />
        <H className="mt-3 text-[1rem] sm:text-[1.14rem]"><span className="hl">{a.title}</span></H>
      </Link>
      <Meta a={a} tz={tz} />
    </article>
  );
}
export function RowCard({ a, tz, H = "h3", big }: { a: Card; tz: string; H?: "h2" | "h3"; big?: boolean }) {
  return (
    <article className="flex gap-4 border-t border-line py-4 first:border-0 first:pt-0">
      <div className="min-w-0 flex-1">
        <H className={big ? "text-[1.15rem] sm:text-[1.35rem]" : "text-[1.02rem]"}><Link href={href(a)} className="hl">{a.title}</Link></H>
        {big && a.excerpt ? <p className="mt-1.5 line-clamp-2 text-muted max-sm:hidden">{a.excerpt}</p> : null}
        <Meta a={a} tz={tz} />
      </div>
      {a.featured_image ? <Link href={href(a)} tabIndex={-1} aria-hidden className={big ? "w-28 shrink-0 sm:w-64" : "w-28 shrink-0"}><Pic a={{ ...a, image_alt: "" }} sizes={big ? "256px" : "112px"} /></Link> : null}
    </article>
  );
}
export function Lead({ a, tz, first }: { a: Card; tz: string; first?: boolean }) {
  const H = first ? "h2" : "h3", tile = !first && !a.featured_image;
  return (
    <article className={tile ? "tint flex h-full flex-col justify-end p-6 sm:p-9" : ""}>
      <Link href={href(a)} className="block">
        <Pic a={a} eager={first} sizes="(min-width: 1024px) 720px, 100vw" className="aspect-[16/10]" />
        <H className={`mt-4 ${first ? "text-[1.8rem] !leading-[1.22] sm:text-[2.7rem] font-extrabold tracking-[-.01em]" : "text-[1.4rem] sm:text-[1.7rem]"}`}><span className="hl">{a.title}</span></H>
        {a.excerpt || a.subtitle ? <p className={`mt-2 text-muted ${first ? "text-[1.12rem]" : ""} line-clamp-3`}>{a.excerpt || a.subtitle}</p> : null}
      </Link>
      <Meta a={a} tz={tz} />
    </article>
  );
}
export function Wire({ items, tz }: { items: Card[]; tz: string }) {
  return (
    <ol className="wire">
      {items.map((a) => (
        <li key={a.id}>
          <time dateTime={a.published_at} className="text-[.85rem] font-semibold text-link">{ago(a.published_at, tz)}</time>
          <h3 className="text-[1.02rem]"><Link href={href(a)} className="hl">{a.title}</Link></h3>
        </li>
      ))}
    </ol>
  );
}
export function Ranked({ items, cols = "sm:grid-cols-2 lg:grid-cols-3" }: { items: { slug: string; title: string; category_name?: string | null }[]; cols?: string }) {
  return (
    <ol className={`grid gap-x-10 gap-y-6 ${cols}`}>
      {items.map((a, i) => (
        <li key={a.slug} className="flex gap-4">
          <span aria-hidden className="w-9 shrink-0 text-[2.2rem] font-bold leading-none tabular-nums text-link">{i + 1}</span>
          <div><h3 className="text-[1.02rem]"><Link href={href(a)} className="hl">{a.title}</Link></h3>{a.category_name ? <p className="mt-1 text-[.88rem] text-muted">{a.category_name}</p> : null}</div>
        </li>
      ))}
    </ol>
  );
}
export function SectionHead({ children, more, id }: { children: React.ReactNode; more?: { href: string; label: string } | null; id?: string }) {
  return (
    <div className="rule mb-6 flex items-baseline justify-between gap-4">
      <h2 id={id} className="text-[1.6rem] font-extrabold">{children}</h2>
      {more ? <Link href={more.href} className="shrink-0 font-semibold text-link hover:underline">{more.label}</Link> : null}
    </div>
  );
}
/** First screen: lead story, two pictured stories beside it, and the rest as headlines under the lead. */
export function FrontPage({ items, tz }: { items: Card[]; tz: string }) {
  const [top, ...rest] = items, side = rest.filter((a) => a.featured_image).slice(0, 2), below = rest.filter((a) => !side.includes(a));
  return (
    <div className="grid gap-x-8 gap-y-9 lg:grid-cols-9">
      <div className={side.length ? "lg:col-span-6" : "lg:col-span-9"}><Lead a={top} tz={tz} first />
        {below.length ? <div className={`mt-6 grid gap-x-8 border-t border-line ${below.length > 1 ? "sm:grid-cols-2" : ""}`}>{below.map((a) => <div key={a.id} className="border-line pt-4 max-sm:border-b max-sm:pb-4 max-sm:last:border-0"><h3 className="text-[1.12rem]"><Link href={href(a)} className="hl">{a.title}</Link></h3><Meta a={a} tz={tz} /></div>)}</div> : null}
      </div>
      {side.length ? <div className="grid content-start gap-x-4 gap-y-8 max-lg:grid-cols-2 sm:gap-x-8 lg:col-span-3">{side.map((a) => <StoryCard key={a.id} a={a} tz={tz} />)}</div> : null}
    </div>
  );
}
export function SectionBody({ s, tz, first }: { s: HomeSection; tz: string; first?: boolean }) {
  // Large slots go to stories with a picture. The top stories keep the order the editors chose.
  const items = s.kind === "featured" ? s.articles : (() => { const n = s.layout === "split" ? 2 : 1, big = s.articles.filter((a) => a.featured_image).slice(0, n); return [...big, ...s.articles.filter((a) => !big.includes(a))]; })();
  const [top, ...rest] = items;
  if (s.layout === "lead") return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className={rest.length ? "lg:col-span-7" : "lg:col-span-12"}><Lead a={top} tz={tz} first={first} /></div>
      {rest.length ? <div className="lg:col-span-5">{rest.map((a) => <RowCard key={a.id} a={a} tz={tz} />)}</div> : null}
    </div>
  );
  if (s.layout === "list") return <div className="gap-10 md:columns-2 lg:columns-3 [&_li]:break-inside-avoid"><Wire items={s.articles} tz={tz} /></div>;
  if (s.layout === "ranked") return <Ranked items={s.articles} />;
  if (s.layout === "split") return (
    <div className="grid gap-8 md:grid-cols-2">
      {items.slice(0, 2).map((a) => <Lead key={a.id} a={a} tz={tz} />)}
      {s.articles.length > 2 ? <div className="grid gap-x-8 md:col-span-2 md:grid-cols-2">{items.slice(2).map((a) => <div key={a.id} className="border-t border-line py-3"><h3 className="text-[1.05rem]"><Link href={href(a)} className="hl">{a.title}</Link></h3><Meta a={a} tz={tz} /></div>)}</div> : null}
    </div>
  );
  return <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-7 sm:gap-y-9 lg:grid-cols-4">{s.articles.map((a) => <StoryCard key={a.id} a={a} tz={tz} />)}</div>;
}
export function Pager({ page, pages, make }: { page: number; pages: number; make: (n: number) => string }) {
  if (pages < 2) return null;
  const list = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n > 0 && n <= pages);
  return (
    <nav aria-label="Pages" className="mt-10 flex flex-wrap items-center gap-2">
      {page > 1 ? <Link rel="prev" href={make(page - 1)} className="btn btn-line">Newer</Link> : null}
      {list.map((n, i) => <span key={n} className="contents">{i && n - list[i - 1] > 1 ? <span className="px-1 text-muted">…</span> : null}<Link href={make(n)} aria-current={n === page ? "page" : undefined} className={`btn min-w-11 px-3 ${n === page ? "btn-primary" : "btn-line"}`}>{n}</Link></span>)}
      {page < pages ? <Link rel="next" href={make(page + 1)} className="btn btn-line">Older</Link> : null}
    </nav>
  );
}
