import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getSite, siteUrl } from "@/lib/site";
import { fontPairs, themeCss, themeScript } from "@/lib/theme";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite(), base = await siteUrl(s), g = s.general;
  const suffix = s.seo.titleSuffix || g.name, description = s.seo.defaultDescription || g.description;
  return {
    metadataBase: new URL(base),
    title: { default: g.tagline ? `${g.name}: ${g.tagline}` : g.name, template: `%s | ${suffix}` },
    description,
    icons: { icon: g.favicon || "/icon.svg" },
    openGraph: { siteName: g.name, type: "website", locale: "en_IN", description, images: s.seo.ogImage ? [s.seo.ogImage] : undefined },
    twitter: { card: "summary_large_image", site: s.seo.twitterHandle || undefined },
    robots: s.seo.indexing ? { index: true, follow: true, googleBot: { "max-image-preview": "large" } } : { index: false, follow: false },
    verification: s.seo.googleVerification ? { google: s.seo.googleVerification } : undefined,
    alternates: { types: { "application/rss+xml": "/feed.xml" } },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { settings: s } = await getSite(), t = s.theme;
  return (
    <html lang={s.general.language || "en"} data-theme={t.defaultMode === "dark" ? "dark" : "light"} data-layout={t.layout} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss(t) }} />
        <script dangerouslySetInnerHTML={{ __html: themeScript(t.defaultMode, t.allowToggle) }} />
        {(fontPairs[t.fonts] ?? fontPairs["martel-mukta"]).preload.map((f) => <link key={f} rel="preload" href={`/fonts/${f}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />)}
      </head>
      <body>{children}</body>
    </html>
  );
}
