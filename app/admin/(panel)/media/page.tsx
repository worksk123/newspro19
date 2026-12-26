import { Panel } from "@/components/admin/bits";
import { Library } from "@/components/admin/media";
import { PageHead } from "@/components/admin/ui";
import { can, staffPage } from "@/lib/auth";
export const metadata = { title: "Media Library" };
export default async function Page() { const me = await staffPage(); return <><PageHead title="Media Library" note="Large pictures are shrunk before upload, and small copies are made for phones." /><Panel><Library canReplace={can(me, "editor")} /></Panel></>; }
