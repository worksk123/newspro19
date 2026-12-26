import { SettingsForm } from "@/components/admin/managers";
import { staffPage } from "@/lib/auth";
import { mergeSettings } from "@/lib/site";
import { userDb } from "@/lib/supabase";
export const metadata = { title: "Theme & Branding" };
export default async function Page() { await staffPage("super_admin"); const { data } = await (await userDb()).from("website_settings").select("value").eq("key", "theme").single(); return <SettingsForm group="theme" value={mergeSettings({ theme: data?.value } as any).theme} />; }
