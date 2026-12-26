import type { Metadata } from "next";
import { PasswordForm } from "@/components/site/forms";
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; link?: string }> }) {
  await searchParams;
  return <div className="wrap py-12"><div className="mx-auto max-w-md"><h1 className="mb-6 text-[2.1rem] font-extrabold">Choose a new password</h1><PasswordForm /></div></div>;
}
