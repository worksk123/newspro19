import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/site/forms";
import { getMe } from "@/lib/auth";
import { getSite } from "@/lib/site";
export const metadata: Metadata = { title: "Newsroom sign in", robots: { index: false, follow: false } };
export default async function Page() {
  const [me, { settings: s }] = await Promise.all([getMe(), getSite()]); if (me?.role) redirect("/admin");
  return <main className="grid min-h-dvh bg-secondary text-on-secondary lg:grid-cols-2"><div className="flex flex-col justify-end p-8 lg:p-14"><p className="font-head text-[2rem] font-extrabold leading-tight lg:text-[3.4rem]">{s.general.name}</p><p className="mt-2 text-[1.15rem] opacity-85">Newsroom</p></div><div className="grid content-center bg-bg p-6 text-ink sm:p-12"><div className="mx-auto w-full max-w-sm"><h1 className="mb-2 text-[1.8rem] font-extrabold">Newsroom sign in</h1><p className="mb-6 text-muted">For editors, authors and administrators.</p><LoginForm admin /></div></div></main>;
}
