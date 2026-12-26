import { Panel, roleName } from "@/components/admin/bits";
import { PageHead } from "@/components/admin/ui";
import { PasswordForm, ProfileForm } from "@/components/site/forms";
import { staffPage } from "@/lib/auth";
export const metadata = { title: "Admin Profile" };
export default async function Page() { const me = await staffPage(); return <><PageHead title="Admin Profile" note={`You are signed in as ${roleName[me.role]}.`} /><div className="grid items-start gap-6 lg:grid-cols-2"><Panel title="Your details"><ProfileForm name={me.full_name} email={me.email} avatar={me.avatar_url} /></Panel><Panel title="Change password"><PasswordForm /></Panel></div></>; }
