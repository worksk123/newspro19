import type { Settings } from "./types";
import { readable } from "./format";

const face = (family: string, file: string, weights: number[], devanagari: boolean) =>
  weights.flatMap((w) => [
    `@font-face{font-family:"${family}";font-style:normal;font-weight:${w};font-display:swap;src:url(/fonts/${file}-latin-${w}-normal.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC,U+2122,U+2212}`,
    ...(devanagari ? [`@font-face{font-family:"${family}";font-style:normal;font-weight:${w};font-display:swap;src:url(/fonts/${file}-devanagari-${w}-normal.woff2) format("woff2");unicode-range:U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF}`] : []),
  ]).join("");

export const fontPairs: Record<string, { label: string; head: string; body: string; css: string; preload: string[] }> = {
  "martel-mukta": { label: "Martel and Mukta (English and Hindi newspaper)", head: '"Martel",Georgia,serif', body: '"Mukta",system-ui,sans-serif', css: face("Martel", "martel", [400, 700, 800], true) + face("Mukta", "mukta", [400, 600, 700], true), preload: ["martel-latin-800-normal", "mukta-latin-400-normal"] },
  "newsreader-public": { label: "Newsreader and Public Sans (classic English)", head: '"Newsreader","Martel",Georgia,serif', body: '"Public Sans","Mukta",system-ui,sans-serif', css: face("Newsreader", "newsreader", [400, 600, 700], false) + face("Public Sans", "public-sans", [400, 600, 700], false) + face("Martel", "martel", [400, 700, 800], true) + face("Mukta", "mukta", [400, 600, 700], true), preload: ["newsreader-latin-700-normal", "public-sans-latin-400-normal"] },
  "poppins-mukta": { label: "Poppins and Mukta (modern, English and Hindi)", head: '"Poppins",system-ui,sans-serif', body: '"Mukta",system-ui,sans-serif', css: face("Poppins", "poppins", [400, 600, 700], true) + face("Mukta", "mukta", [400, 600, 700], true), preload: ["poppins-latin-700-normal", "mukta-latin-400-normal"] },
};

export const presets = [
  { name: "Bottle green", primary: "#0B4A3F", secondary: "#14312B", accent: "#F2A900", background: "#FFFFFF" },
  { name: "Ink blue", primary: "#17346B", secondary: "#101E3C", accent: "#E8672B", background: "#FFFFFF" },
  { name: "Press red", primary: "#A3182A", secondary: "#2B1417", accent: "#1F7A8C", background: "#FFFFFF" },
  { name: "Plum", primary: "#5A2A5C", secondary: "#2A162B", accent: "#D9A21B", background: "#FCFBFD" },
  { name: "Graphite", primary: "#26313B", secondary: "#171D23", accent: "#00A3A3", background: "#F8FAFB" },
];

const hex = (v: string, d: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
export function themeCss(t: Settings["theme"]) {
  const p = hex(t.primary, "#0B4A3F"), s = hex(t.secondary, "#14312B"), a = hex(t.accent, "#F2A900"), f = fontPairs[t.fonts] ?? fontPairs["martel-mukta"];
  // A very dark page colour would hide the light theme's text, so it falls back to white.
  let bg = hex(t.background, "#FFFFFF"); if (readable(bg) === "#FFFFFF") bg = "#FFFFFF";
  const width = { wide: "1320px", standard: "1180px", boxed: "1180px" }[t.layout] ?? "1320px";
  return `${f.css}:root{--primary:${p};--link:${p};--on-primary:${readable(p)};--secondary:${s};--on-secondary:${readable(s)};--accent:${a};--on-accent:${readable(a)};--bg:${bg};--font-head:${f.head};--font-body:${f.body};--page:${width}}`
    + `[data-theme=dark]{--link:color-mix(in oklab,${p} 50%,white);--bg:#101816}`;
}
export const themeScript = (mode: string, allow: boolean) =>
  `(function(){var m=${JSON.stringify(["light", "dark", "system"].includes(mode) ? mode : "light")};try{${allow ? 'm=localStorage.getItem("theme")||m' : ""}}catch(e){}if(m==="system")m=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=m})()`;
