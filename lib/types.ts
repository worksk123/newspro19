export type Role = "super_admin" | "editor" | "author";
export type Status = "draft" | "review" | "scheduled" | "published" | "trash";
export type Doc = { type: string; content?: Doc[]; text?: string; attrs?: Record<string, any>; marks?: { type: string; attrs?: Record<string, any> }[] };
export type Card = {
  id: string; slug: string; title: string; subtitle: string; excerpt: string; featured_image: string | null; image_alt: string;
  published_at: string; updated_at: string; reading_minutes: number; view_count: number; is_breaking: boolean;
  category_name: string | null; category_slug: string | null; author_name: string | null; author_slug: string | null;
};
export type GalleryImage = { src: string; alt: string; caption: string };
export type Article = Card & {
  content: Doc; image_caption: string; gallery: GalleryImage[]; source_name: string; source_url: string; seo_title: string; seo_description: string;
  canonical_url: string; focus_keyword: string; subcategory: { name: string; slug: string } | null;
  author: { name: string; slug: string; designation: string; bio: string; photo_url: string | null } | null;
  tags: { name: string; slug: string }[]; prev: { title: string; slug: string } | null; next: { title: string; slug: string } | null; related: Card[]; popular: Card[]; latest: Card[];
};
export type Category = { id: string; parent_id: string | null; name: string; slug: string };
export type NavItem = { id: string; location: "header" | "footer"; group: string; label: string; href: string };
export type Settings = {
  general: { name: string; tagline: string; description: string; logo: string; logoDark: string; favicon: string; email: string; timezone: string; language: string; social: Record<string, string> };
  header: { layout: "standard" | "centered" | "compact"; showBreaking: boolean; showUtilityBar: boolean; showCategoryBar: boolean; sticky: boolean; breakingLabel: string };
  footer: { logo: string; description: string; copyright: string; showNavigation: boolean; showSocial: boolean; showNewsletter: boolean };
  theme: { primary: string; secondary: string; accent: string; background: string; fonts: string; layout: "wide" | "standard" | "boxed"; defaultMode: "light" | "dark" | "system"; allowToggle: boolean };
  seo: { siteUrl: string; titleSuffix: string; defaultDescription: string; ogImage: string; twitterHandle: string; indexing: boolean; googleVerification: string };
};
export type Site = { settings: Settings; categories: Category[]; navigation: NavItem[]; breaking: { title: string; slug: string; published_at: string }[] };
export type HomeSection = { id: string; kind: string; heading: string; layout: string; category: { name: string; slug: string } | null; articles: Card[] };
export type Media = { id: string; path: string; url: string; file_name: string; mime_type: string; width: number; height: number; size_bytes: number; alt_text: string; caption: string; created_at: string };
export type Result<T = unknown> = { ok: true; data?: T; message?: string } | { ok: false; error: string };
