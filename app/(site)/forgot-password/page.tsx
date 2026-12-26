import type { Metadata } from "next";
import { ForgotForm } from "@/components/site/forms";
export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; link?: string }> }) {
  await searchParams;
  return <div className="wrap py-12"><div className="mx-auto max-w-md"><h1 className="mb-6 text-[2.1rem] font-extrabold">Reset your password</h1><p className="mb-5 text-muted">Enter your email and we will send a link to choose a new password.</p><ForgotForm /></div></div>;
}
