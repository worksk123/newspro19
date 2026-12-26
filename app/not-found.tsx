import Link from "next/link";
export default function NotFound() {
  return <main className="wrap grid min-h-[60dvh] content-center py-20"><h1 className="text-[2.4rem] font-extrabold">This page is not here</h1><p className="mt-3 max-w-lg text-[1.12rem] text-muted">The address may be wrong, or the story was taken down. Search for it or start from the front page.</p><p className="mt-6 flex gap-3"><Link href="/" className="btn btn-primary">Go to the front page</Link><Link href="/search" className="btn btn-line">Search the news</Link></p></main>;
}
