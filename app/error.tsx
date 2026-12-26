"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main className="wrap grid min-h-[60dvh] content-center py-20"><h1 className="text-[2.2rem] font-extrabold">This page could not load</h1><p className="mt-3 max-w-lg text-[1.12rem] text-muted">The server did not answer in time. Try again in a moment.</p><p className="mt-6"><button className="btn btn-primary" onClick={() => reset()}>Try again</button></p></main>;
}
