// A small Supabase-compatible API over a local Postgres, so the whole site can be
// tested end to end with the real migrations, triggers and RLS. Never deploy this.
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const PORT = Number(process.env.PORT || 54321);
const FILES = process.env.FILES_DIR || "/tmp/newspro-storage";
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL || "postgres://postgres@127.0.0.1:54329/newspro", max: 8 });
for (const t of [1082, 1114, 1184, 20, 1700]) pg.types.setTypeParser(t, (v) => (t === 20 || t === 1700 ? Number(v) : t === 1184 ? v.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00") : v));
const secret = "local-test-only";
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const sign = (p) => { const h = b64({ alg: "HS256", typ: "JWT" }) + "." + b64(p); return h + "." + crypto.createHmac("sha256", secret).update(h).digest("base64url"); };
const verify = (t) => { try { const [a, b, c] = t.split("."); if (crypto.createHmac("sha256", secret).update(a + "." + b).digest("base64url") !== c) return null; const p = JSON.parse(Buffer.from(b, "base64url")); return p.exp > Date.now() / 1000 ? p : null; } catch { return null; } };
const id = (s) => '"' + String(s).replace(/"/g, "") + '"';
const body = (req) => new Promise((r) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => r(Buffer.concat(c))); });

async function as(req, fn) {
  const claims = verify((req.headers.authorization || "").replace("Bearer ", ""));
  const c = await db.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.headers',$2,true)", [claims ? JSON.stringify(claims) : "", JSON.stringify(req.headers)]);
    await c.query(`set local role ${claims ? "authenticated" : "anon"}`);
    const r = await fn(c, claims);
    await c.query("commit");
    return r;
  } catch (e) { await c.query("rollback"); throw e; } finally { c.release(); }
}
function where(params, args) {
  const out = [];
  const one = (col, expr) => {
    let not = ""; if (expr.startsWith("not.")) { not = "not "; expr = expr.slice(4); }
    const i = expr.indexOf("."), op = expr.slice(0, i), v = expr.slice(i + 1);
    const push = (x) => { args.push(x); return "$" + args.length; };
    const m = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
    if (m[op]) return `${not}${id(col)}::text ${m[op]} ${push(v)}`.replace(/::text (>=|<=|>|<) (\$\d+)/, " $1 $2");
    if (op === "is") return `${id(col)} is ${not}${v === "null" ? "null" : v}`;
    if (op === "ilike") return `${not}${id(col)} ilike ${push(v.replace(/\*/g, "%"))}`;
    if (op === "in") return `${not}${id(col)}::text = any(${push(v.slice(1, -1).split(",").map((s) => s.replace(/^"|"$/g, "")))}::text[])`;
    throw Object.assign(new Error("op " + op), { code: "PGRST100" });
  };
  for (const [k, v] of params) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(k)) continue;
    if (k === "or") { const parts = v.slice(1, -1).match(/(?:[^,(]|\([^)]*\))+/g); out.push("(" + parts.map((p) => { const i = p.indexOf("."); return one(p.slice(0, i), p.slice(i + 1).replace(/^(\w+\.)"(.*)"$/, "$1$2")); }).join(" or ") + ")"); }
    else out.push(one(k, v));
  }
  return out.length ? " where " + out.join(" and ") : "";
}
const cols = (s) => (!s || s === "*" ? "*" : s.split(",").map((c) => id(c.trim())).join(","));
const val = (v) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v);

async function rest(req, url, res) {
  const name = url.pathname.split("/")[3], raw = await body(req), json = raw.length ? JSON.parse(raw) : {};
  const prefer = req.headers.prefer || "", single = (req.headers.accept || "").includes("vnd.pgrst.object");
  if (name === "rpc") {
    const fn = url.pathname.split("/")[4], keys = Object.keys(json);
    const r = await as(req, (c) => c.query(`select public.${id(fn)}(${keys.map((k, i) => `${id(k)} => $${i + 1}`).join(",")}) as r`, keys.map((k) => (Array.isArray(json[k]) ? json[k] : val(json[k])))));
    return send(res, 200, r.rows[0].r);
  }
  const r = await as(req, async (c) => {
    const args = []; let sql, total = null;
    const types = async () => Object.fromEntries((await c.query("select column_name n, udt_name t from information_schema.columns where table_schema='public' and table_name=$1", [name])).rows.map((x) => [x.n, x.t]));
    if (req.method === "GET" || req.method === "HEAD") {
      const w = where(url.searchParams, args), n = args.length;
      if (prefer.includes("count=exact")) total = (await c.query(`select count(*)::int n from public.${id(name)}${w}`, args.slice(0, n))).rows[0].n;
      const o = url.searchParams.get("order");
      sql = `select ${cols(url.searchParams.get("select"))} from public.${id(name)}${w}` + (o ? " order by " + o.split(",").map((x) => { const [a, ...m] = x.split("."); return id(a) + (m.includes("desc") ? " desc" : " asc") + (m.includes("nullslast") ? " nulls last" : m.includes("nullsfirst") ? " nulls first" : ""); }).join(",") : "");
      if (url.searchParams.get("limit")) sql += " limit " + Number(url.searchParams.get("limit"));
      if (url.searchParams.get("offset")) sql += " offset " + Number(url.searchParams.get("offset"));
    } else {
      const ty = await types(), cast = (k) => (ty[k]?.startsWith("_") ? "::" + ty[k].slice(1) + "[]" : ""), conv = (k, v) => (ty[k]?.startsWith("_") ? v : val(v));
      const ret = prefer.includes("return=representation") ? " returning " + cols(url.searchParams.get("select")) : "";
      if (req.method === "POST") {
        const rows = Array.isArray(json) ? json : [json], ks = [...new Set(rows.flatMap(Object.keys))];
        sql = `insert into public.${id(name)} (${ks.map(id)}) values ` + rows.map((row) => "(" + ks.map((k) => { if (!(k in row)) return "default"; args.push(conv(k, row[k])); return "$" + args.length + cast(k); }) + ")").join(",");
        if (prefer.includes("resolution=")) { const cf = url.searchParams.get("on_conflict"); sql += ` on conflict (${cf.split(",").map(id)}) ` + (prefer.includes("ignore") ? "do nothing" : "do update set " + ks.map((k) => `${id(k)}=excluded.${id(k)}`)); }
        sql += ret;
      } else if (req.method === "PATCH") {
        const set = Object.keys(json).map((k) => { args.push(conv(k, json[k])); return `${id(k)}=$${args.length}${cast(k)}`; });
        sql = `update public.${id(name)} set ${set}${where(url.searchParams, args)}${ret}`;
      } else sql = `delete from public.${id(name)}${where(url.searchParams, args)}${ret}`;
    }
    const q = await c.query(sql, args);
    if (single && q.rows.length !== 1) throw Object.assign(new Error("Cannot coerce the result to a single JSON object"), { code: "PGRST116", details: `The result contains ${q.rows.length} rows`, http: 406 });
    return { rows: q.rows, total };
  });
  if (r.total !== null) res.setHeader("content-range", `0-${r.rows.length}/${r.total}`);
  send(res, 200, single ? r.rows[0] : r.rows);
}
const userOut = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, user_metadata: u.raw_user_meta_data, app_metadata: {}, identities: [{}], created_at: u.created_at });
async function session(u) {
  const s = (await db.query("insert into auth.sessions(user_id) values($1) returning *", [u.id])).rows[0], exp = Math.floor(Date.now() / 1000) + 3600;
  return { access_token: sign({ sub: u.id, role: "authenticated", email: u.email, session_id: s.id, exp }), token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: s.refresh, user: userOut(u) };
}
async function auth(req, url, res) {
  const p = url.pathname.replace("/auth/v1/", ""), raw = await body(req), j = raw.length ? JSON.parse(raw) : {};
  const err = (s, c, m) => send(res, s, { code: s, error_code: c, msg: m });
  const claims = verify((req.headers.authorization || "").replace("Bearer ", ""));
  if (p === "signup") {
    if ((await db.query("select 1 from auth.users where email=$1", [j.email])).rowCount) return err(422, "user_already_exists", "User already registered");
    return send(res, 200, await session((await db.query("insert into auth.users(email,password,raw_user_meta_data) values($1,$2,$3) returning *", [j.email, j.password, j.data || {}])).rows[0]));
  }
  if (p === "token") {
    const g = url.searchParams.get("grant_type"); let u;
    if (g === "password") u = (await db.query("select * from auth.users where email=$1 and password=$2", [j.email, j.password])).rows[0];
    if (g === "refresh_token") u = (await db.query("select u.* from auth.sessions s join auth.users u on u.id=s.user_id where refresh=$1", [j.refresh_token])).rows[0];
    if (g === "pkce") u = (await db.query("select u.* from auth.codes c join auth.users u on u.id=c.user_id where code=$1", [j.auth_code])).rows[0];
    if (!u) return err(400, "invalid_credentials", "Invalid login credentials");
    if (u.banned_until && new Date(u.banned_until) > new Date()) return err(400, "user_banned", "User is banned");
    return send(res, 200, await session(u));
  }
  if (p === "recover") { const u = (await db.query("select id from auth.users where email=$1", [j.email])).rows[0]; if (u) await db.query("insert into auth.codes(user_id) values($1)", [u.id]); return send(res, 200, {}); }
  if (!claims) return err(401, "no_authorization", "Unauthorized");
  if (!(await db.query("select 1 from auth.sessions where id=$1", [claims.session_id])).rowCount) return err(403, "session_not_found", "Session not found");
  if (p === "logout") { await db.query("delete from auth.sessions where id=$1", [claims.session_id]); return send(res, 204, ""); }
  if (p === "user") { if (req.method === "PUT") await db.query("update auth.users set password=coalesce($2,password) where id=$1", [claims.sub, j.password]); return send(res, 200, userOut((await db.query("select * from auth.users where id=$1", [claims.sub])).rows[0])); }
  err(404, "not_found", p);
}
async function storage(req, url, res) {
  let p = decodeURIComponent(url.pathname.replace("/storage/v1/object/", "")), pub = p.startsWith("public/"); if (pub) p = p.slice(7);
  const bucket = p.split("/")[0], name = p.slice(bucket.length + 1), file = path.join(FILES, bucket, name.replace(/\.\./g, ""));
  if (req.method === "GET") { if (!fs.existsSync(file)) return send(res, 404, {}); res.setHeader("content-type", { webp: "image/webp", png: "image/png", jpg: "image/jpeg", gif: "image/gif" }[file.split(".").pop()] || "application/octet-stream"); return res.end(fs.readFileSync(file)); }
  const raw = await body(req);
  if (req.method === "DELETE") { const { prefixes } = JSON.parse(raw); const r = await as(req, (c) => c.query("delete from storage.objects where bucket_id=$1 and name=any($2) returning name", [bucket, prefixes])); r.rows.forEach((x) => fs.rmSync(path.join(FILES, bucket, x.name), { force: true })); return send(res, 200, r.rows); }
  await as(req, (c, cl) => c.query("insert into storage.objects(bucket_id,name,owner_id) values($1,$2,$3)", [bucket, name, cl?.sub]));
  let data = raw; const m = /boundary=(.+)$/.exec(req.headers["content-type"] || "");
  if (m) { const f = await new Response(raw, { headers: { "content-type": req.headers["content-type"] } }).formData(); for (const v of f.values()) if (typeof v !== "string") data = Buffer.from(await v.arrayBuffer()); }
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data);
  send(res, 200, { Key: p, path: name, Id: crypto.randomUUID() });
}
function send(res, s, o) { res.statusCode = s; if (s === 204) return res.end(); res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o ?? null)); }
http.createServer(async (req, res) => {
  res.setHeader("access-control-allow-origin", "*"); res.setHeader("access-control-allow-headers", "*,authorization,apikey,content-type,x-client-info,prefer"); res.setHeader("access-control-allow-methods", "*"); res.setHeader("access-control-expose-headers", "*");
  if (req.method === "OPTIONS") return res.end();
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname.startsWith("/rest/v1/")) await rest(req, url, res);
    else if (url.pathname.startsWith("/auth/v1/")) await auth(req, url, res);
    else if (url.pathname.startsWith("/storage/v1/")) await storage(req, url, res);
    else send(res, 404, {});
  } catch (e) {
    if (process.env.DEBUG) console.log(req.method, req.url, e.message);
    send(res, e.http || (e.code === "42501" ? 403 : 400), { code: e.code, message: e.message, details: e.details ?? null, hint: null, statusCode: e.code === "42501" ? "403" : "400", error: e.message });
  }
}).listen(PORT, () => console.log("local supabase on", PORT));
