import type { Metadata } from "next";
import { RegisterForm } from "@/components/site/forms";
export const metadata: Metadata = { title: "Create an account", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; link?: string }> }) {
  const p = await searchParams;
  return <div className="wrap py-12"><div className="mx-auto max-w-md"><h1 className="mb-6 text-[2.1rem] font-extrabold">Create an account</h1><RegisterForm next={p.next} /></div></div>;
}
