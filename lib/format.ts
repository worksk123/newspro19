export function slugify(s: string) {
  return s.normalize("NFC").toLowerCase().replace(/['’"]/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 90).replace(/-+$/, "");
}
export const param = (s: string) => { try { return decodeURIComponent(s).normalize("NFC"); } catch { return s; } };
export const fmtDate = (d: string, tz: string, time = false) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", ...(time ? { hour: "numeric", minute: "2-digit", hour12: true } : {}), timeZone: tz }).format(new Date(d));
export function ago(d: string, tz: string) {
  const m = Math.floor((Date.now() - +new Date(d)) / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.floor(m / 60)} hr ago`;
  if (m < 2880) return "Yesterday";
  return fmtDate(d, tz);
}
export const num = (n: number) => new Intl.NumberFormat("en-IN").format(n);
export const safeUrl = (u: unknown): string | null => {
  if (typeof u !== "string") return null;
  const s = u.trim();
  return /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(s) ? s : null;
};
/** Uploaded pictures carry their size in the file name; larger ones also have 400 and 800 pixel copies. */
export function imageInfo(url: string) {
  const m = /-(\d+)x(\d+)\.(webp|jpg)$/.exec(url);
  if (!m) return { srcSet: undefined, width: undefined, height: undefined };
  const w = +m[1], h = +m[2], set = [400, 800].filter((v) => v < w).map((v) => `${url.replace(/\.(webp|jpg)$/, `-w${v}.$1`)} ${v}w`);
  return { srcSet: set.length ? [...set, `${url} ${w}w`].join(", ") : undefined, width: w, height: h };
}
/** Black or white, whichever reads better on the given colour. */
export function readable(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.36 ? "#111111" : "#FFFFFF";
}
export function docText(d: any): string { return d?.text ?? (d?.content ?? []).map(docText).join(d?.type === "doc" ? "\n" : ""); }
export function parseVideo(u: string): { provider: "youtube" | "vimeo"; id: string } | null {
  const y = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(u);
  if (y) return { provider: "youtube", id: y[1] };
  const v = /vimeo\.com\/(?:video\/)?(\d{6,12})/.exec(u);
  return v ? { provider: "vimeo", id: v[1] } : null;
}
