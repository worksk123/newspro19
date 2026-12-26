import type { Metadata } from "next";
import { LoginForm } from "@/components/site/forms";
export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; link?: string }> }) {
  const p = await searchParams;
  return <div className="wrap py-12"><div className="mx-auto max-w-md"><h1 className="mb-6 text-[2.1rem] font-extrabold">Sign in</h1><LoginForm next={p.next} notice={p.link ? "That link has expired or was opened in a different browser. If you just confirmed your email, sign in below." : undefined} /></div></div>;
}
