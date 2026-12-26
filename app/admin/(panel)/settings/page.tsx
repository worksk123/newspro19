import { SettingsForm } from "@/components/admin/managers";
import { staffPage } from "@/lib/auth";
import { mergeSettings } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "General Settings" };
export default async function Page() { await staffPage("super_admin"); const { data } = await (await userDb()).from("website_settings").select("value").eq("key", "general").single(); return <SettingsForm group="general" value={mergeSettings({ general: data?.value } as any).general} />; }
