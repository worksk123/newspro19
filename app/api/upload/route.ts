import { can, getMe, limited, say } from "@/lib/auth";
import { userDb } from "@/lib/supabase";

const kinds: Record<string, { mime: string; ext: string }> = { webp: { mime: "image/webp", ext: "webp" }, jpg: { mime: "image/jpeg", ext: "jpg" }, png: { mime: "image/png", ext: "png" }, gif: { mime: "image/gif", ext: "gif" } };
/** The first bytes decide the type. The name and declared type are not trusted. */
function sniff(b: Uint8Array) {
  const s = String.fromCharCode(...b.slice(0, 12));
  if (s.startsWith("RIFF") && s.slice(8) === "WEBP") return kinds.webp;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return kinds.jpg;
  if (s.startsWith("\x89PNG\r\n\x1a\n")) return kinds.png;
  if (s.startsWith("GIF87a") || s.startsWith("GIF89a")) return kinds.gif;
  return null;
}
const no = (error: string, status = 400) => Response.json({ ok: false, error }, { status });
const copies = (path: string) => [400, 800].map((w) => path.replace(/\.(webp|jpg)$/, `-w${w}.$1`)).filter((p) => p !== path);

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host")) return no("This request came from another website.", 403);
  const me = await getMe(); if (!me) return no("Your session ended. Sign in again.", 401);
  if (Number(req.headers.get("content-length") ?? 0) > 12_000_000) return no("The image is too large. The limit is 8 MB.", 413);
  if (await limited("UPLOAD_LIMITER", me.id)) return no("Too many uploads at once. Wait a minute.", 429);
  const f = await req.formData(), avatar = f.get("kind") === "avatar", replace = f.get("replace");
  if (!avatar && !can(me, replace ? "editor" : "author")) return no("Your role does not allow this.", 403);
  const file = f.get("file"), w = Number(f.get("width")), h = Number(f.get("height"));
  if (!(file instanceof File)) return no("Choose an image to upload.");
  if (file.size > (avatar ? 2_097_152 : 8_388_608)) return no(`The image is too large. The limit is ${avatar ? 2 : 8} MB.`, 413);
  if (![w, h].every((n) => Number.isInteger(n) && n > 0 && n < 20000)) return no("The image size could not be read.");
  const bytes = new Uint8Array(await file.arrayBuffer()), type = sniff(bytes);
  if (!type) return no("Upload a JPG, PNG, WebP or GIF image.", 415);

  const db = await userDb(), id = crypto.randomUUID(), bucket = avatar ? "avatars" : "media", d = new Date();
  const small = type.ext === "webp" || type.ext === "jpg" ? [400, 800].filter((v) => v < w) : [];
  const parts: [number, Uint8Array][] = [];
  if (!avatar) for (const v of small) {
    const p = f.get("w" + v); if (!(p instanceof File)) return no("A resized copy is missing. Try again.");
    const b = new Uint8Array(await p.arrayBuffer()); if (sniff(b) !== type) return no("A resized copy is not valid."); parts.push([v, b]);
  }
  const path = avatar ? `${me.id}/${id}.${type.ext}` : `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${id}-${w}x${h}.${type.ext}`;
  const put = (p: string, b: Uint8Array) => db.storage.from(bucket).upload(p, b, { contentType: type.mime, cacheControl: "31536000", upsert: false });
  const done = await Promise.all([put(path, bytes), ...parts.map(([v, b]) => put(path.replace(/\.(\w+)$/, `-w${v}.$1`), b))]);
  const bad = done.find((r) => r.error); if (bad?.error) return no(say(bad.error), 403);
  const url = db.storage.from(bucket).getPublicUrl(path).data.publicUrl;

  if (avatar) {
    const { error } = await db.from("profiles").update({ avatar_url: url }).eq("id", me.id); if (error) return no(say(error));
    const old = me.avatar_url?.split("/avatars/")[1]; if (old) await db.storage.from("avatars").remove([old]);
    return Response.json({ ok: true, data: { url } });
  }
  const name = file.name.slice(0, 180);
  if (typeof replace === "string" && replace) {
    const { data: old, error } = await db.rpc("replace_media", { p_id: replace, p_path: path, p_url: url, p_mime: type.mime, p_width: w, p_height: h, p_size: bytes.length, p_name: name });
    if (error) { await db.storage.from("media").remove([path, ...copies(path)]); return no(say(error)); }
    await db.storage.from("media").remove([old, ...copies(old)]);
    return Response.json({ ok: true, data: (await db.from("media").select("*").eq("id", replace).single()).data });
  }
  const { data, error } = await db.from("media").insert({ path, url, file_name: name, mime_type: type.mime, width: w, height: h, size_bytes: bytes.length, alt_text: String(f.get("alt") ?? "").slice(0, 300), uploaded_by: me.id }).select("*").single();
  if (error) { await db.storage.from("media").remove([path, ...copies(path)]); return no(say(error)); }
  return Response.json({ ok: true, data });
}
