import type { Result } from "./types";
async function draw(img: ImageBitmap, w: number, type: string) {
  const c = document.createElement("canvas"); c.width = w; c.height = Math.max(1, Math.round((img.height * w) / img.width));
  const x = c.getContext("2d")!; x.imageSmoothingQuality = "high"; if (type === "image/jpeg") { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); } x.drawImage(img, 0, 0, c.width, c.height);
  return { blob: await new Promise<Blob | null>((r) => c.toBlob(r, type, 0.82)), w: c.width, h: c.height };
}
/** Shrinks large pictures in the browser and makes 400 and 800 pixel copies, then sends them to the server for checking. */
export async function upload<T>(file: File, extra: Record<string, string> = {}): Promise<Result<T>> {
  try {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return { ok: false, error: `${file.name}: upload a JPG, PNG, WebP or GIF image.` };
    if (file.size > 30 * 1024 * 1024) return { ok: false, error: `${file.name} is larger than 30 MB.` };
    let img: ImageBitmap; try { img = await createImageBitmap(file); } catch { return { ok: false, error: `${file.name} is damaged or is not an image.` }; }
    const f = new FormData(), avatar = extra.kind === "avatar", keep = file.type === "image/gif" || (file.type === "image/png" && img.width <= 600 && file.size < 400_000 && !avatar);
    if (keep) { f.set("file", file, file.name); f.set("width", String(img.width)); f.set("height", String(img.height)); }
    else {
      const max = avatar ? 320 : 1920; let type = "image/webp", main = await draw(img, Math.min(max, img.width), type);
      if (main.blob?.type !== type) { type = "image/jpeg"; main = await draw(img, Math.min(max, img.width), type); }
      const name = file.name.replace(/\.\w+$/, "") + (type === "image/webp" ? ".webp" : ".jpg");
      f.set("file", main.blob!, name); f.set("width", String(main.w)); f.set("height", String(main.h));
      if (!avatar) for (const w of [400, 800]) if (w < main.w) f.set("w" + w, (await draw(img, w, type)).blob!, name);
    }
    for (const [k, v] of Object.entries(extra)) f.set(k, v);
    const r = await fetch("/api/upload", { method: "POST", body: f });
    return await r.json();
  } catch { return { ok: false, error: `${file.name} could not be uploaded. Check your connection and try again.` }; }
}
