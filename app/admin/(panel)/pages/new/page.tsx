import { PageEditor } from "@/components/admin/managers";
import { staffPage } from "@/lib/auth";
export const metadata = { title: "Add Page" };
export default async function Page() { await staffPage("editor"); return <PageEditor row={{ id: "", title: "", slug: "", content: { type: "doc", content: [] }, is_published: false, seo_title: "", seo_description: "" }} />; }
