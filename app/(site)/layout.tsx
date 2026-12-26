import { Footer, Header } from "@/components/site/chrome";
import { getSite } from "@/lib/site";
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite();
  return <div className="site flex min-h-dvh flex-col bg-bg"><Header site={site} /><main id="main" className="flex-1">{children}</main><Footer site={site} /></div>;
}
