import { cache } from "react";
import { headers } from "next/headers";
import { publicDb } from "./supabase";
import type { Article, Card, HomeSection, Settings, Site } from "./types";

export const defaults: Settings = {
  general: { name: "NewsPro19", tagline: "", description: "", logo: "", logoDark: "", favicon: "", email: "", timezone: "Asia/Kolkata", language: "en", social: {} },
  header: { layout: "standard", showBreaking: true, showUtilityBar: true, showCategoryBar: true, sticky: true, breakingLabel: "Breaking" },
  footer: { logo: "", description: "", copyright: "© {year} {name}", showNavigation: true, showSocial: true, showNewsletter: false },
  theme: { primary: "#0B4A3F", secondary: "#14312B", accent: "#F2A900", background: "#FFFFFF", fonts: "martel-mukta", layout: "wide", defaultMode: "light", allowToggle: true },
  seo: { siteUrl: "", titleSuffix: "", defaultDescription: "", ogImage: "", twitterHandle: "", indexing: true, googleVerification: "" },
};

export function mergeSettings(raw: Partial<Settings> | null | undefined): Settings {
  const out = {} as any;
  for (const k of Object.keys(defaults) as (keyof Settings)[]) out[k] = { ...defaults[k], ...(raw?.[k] ?? {}) };
  return out;
}

// Settings, menus and categories are the same for everyone, so each Worker
// instance keeps them for a few seconds. Admin changes show within that time.
let memo: { at: number; site: Site } | null = null;
export const forgetSite = () => { memo = null; };
export const getSite = cache(async (): Promise<Site> => {
  if (memo && Date.now() - memo.at < 10_000) return memo.site;
  const { data, error } = await publicDb().rpc("get_site");
  if (error) {
    console.error("get_site", error.message);
    if (memo) return memo.site;
    return { settings: defaults, categories: [], navigation: [], breaking: [] };
  }
  const site: Site = { ...data, settings: mergeSettings(data.settings) };
  memo = { at: Date.now(), site };
  return site;
});

export async function getHome(): Promise<HomeSection[]> {
  const { data, error } = await publicDb().rpc("get_home");
  if (error) throw new Error(error.message);
  return data;
}
export const getArticle = cache(async (slug: string): Promise<(Article & { redirect?: string }) | null> => {
  const { data, error } = await publicDb().rpc("get_article", { p_slug: slug });
  if (error) throw new Error(error.message);
  return data;
});
export type SearchArgs = { q?: string; category?: string; tag?: string; author?: string; days?: number; sort?: string; page?: number; size?: number };
export async function searchArticles(a: SearchArgs): Promise<{ total: number; items: Card[] }> {
  const size = a.size ?? 12;
  const { data, error } = await publicDb().rpc("search_articles", {
    p_q: a.q ?? "", p_category: a.category || null, p_tag: a.tag || null, p_author: a.author || null, p_days: a.days || null,
    p_sort: a.sort ?? "relevance", p_limit: size, p_offset: ((a.page ?? 1) - 1) * size,
  });
  if (error) throw new Error(error.message);
  return data;
}
export async function siteUrl(s: Settings) {
  if (/^https?:\/\//.test(s.seo.siteUrl)) return s.seo.siteUrl.replace(/\/+$/, "");
  const h = await headers(), host = h.get("host") ?? "localhost";
  return `${/^(localhost|127\.)/.test(host) ? "http" : "https"}://${host}`;
}
