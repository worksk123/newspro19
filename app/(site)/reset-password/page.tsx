import type { Metadata } from "next";
import { AccountAside } from "@/components/site/AccountAside";
import { PasswordForm } from "@/components/site/forms";
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; link?: string }> }) {
  await searchParams;
  return <div className="wrap py-12 lg:py-16"><div className="mx-auto grid max-w-5xl border border-line lg:grid-cols-2"><AccountAside /><div className="p-6 sm:p-10"><h1 className="mb-6 text-[2.1rem] font-extrabold">Choose a new password</h1><PasswordForm /></div></div></div>;
}
