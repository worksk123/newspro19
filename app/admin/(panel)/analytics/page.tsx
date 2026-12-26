import Link from "next/link";
import { Panel } from "@/components/admin/bits";
import { Columns, Rows } from "@/components/admin/charts";
import { PageHead } from "@/components/admin/ui";
import { staffPage } from "@/lib/auth";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Analytics" };
export default async function Page({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await staffPage(); const v = Number((await searchParams).days), days = [7, 30, 90, 365].includes(v) ? v : 30, { data: a, error } = await (await userDb()).rpc("analytics", { p_days: days }); if (error) throw new Error(error.message);
  return <><PageHead title="Analytics" note="One view is one reader opening an article. Reloads within six hours and known bots are not counted."><div className="flex gap-2">{[[7, "7 days"], [30, "30 days"], [90, "90 days"], [365, "1 year"]].map(([d, l]) => <Link key={d} href={`?days=${d}`} aria-current={d === days ? "true" : undefined} className={`btn btn-sm ${d === days ? "btn-primary" : "btn-line"}`}>{l}</Link>)}</div></PageHead>
    <div className="grid gap-6 xl:grid-cols-2"><Panel title="Daily views" className="xl:col-span-2"><Columns rows={a.daily} unit="day" /></Panel><Panel title="Weekly traffic"><Columns rows={a.weekly} unit="week" /></Panel><Panel title="Monthly traffic"><Columns rows={a.monthly} unit="month" /></Panel><Panel title="Category performance"><Rows rows={a.categories} empty="No views in this period." /></Panel><Panel title="Most popular articles"><Rows rows={a.articles} empty="No views in this period." /></Panel></div></>;
}
