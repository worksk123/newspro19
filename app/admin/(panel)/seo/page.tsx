import { SettingsForm } from "@/components/admin/managers";
import { staffPage } from "@/lib/auth";
import { mergeSettings } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "SEO Settings" };
export default async function Page() { await staffPage("super_admin"); const { data } = await (await userDb()).from("website_settings").select("value").eq("key", "seo").single(); return <SettingsForm group="seo" value={mergeSettings({ seo: data?.value } as any).seo} />; }
