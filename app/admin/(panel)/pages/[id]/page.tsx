import { notFound } from "next/navigation";
import { PageEditor } from "@/components/admin/managers";
import { staffPage } from "@/lib/auth";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Edit Page" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { await staffPage("editor"); const { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound(); const { data } = await (await userDb()).from("pages").select("id,title,slug,content,is_published,seo_title,seo_description").eq("id", id).maybeSingle(); if (!data) notFound(); return <PageEditor key={id} row={data as any} />; }
