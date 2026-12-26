// Checks Row Level Security directly in the database, with no website code involved.
import pg from "pg";
import assert from "node:assert/strict";
const db = new pg.Client(process.env.DATABASE_URL || "postgres://postgres@127.0.0.1:54329/newspro");
await db.connect(); await db.query("begin");
const mk = async (e) => (await db.query("insert into auth.users(email, raw_user_meta_data) values($1, jsonb_build_object('full_name',$1::text)) returning id", [e])).rows[0].id;
const [boss, ed, au, au2, reader, other] = [await mk("boss@t.in"), await mk("ed@t.in"), await mk("au@t.in"), await mk("au2@t.in"), await mk("reader@t.in"), await mk("other@t.in")];
await db.query("delete from user_roles"); await db.query("select bootstrap_super_admin('boss@t.in')");
let n = 0, bad = 0;
async function as(uid, sql, args = []) {
  await db.query("savepoint s");
  try {
    await db.query("select set_config('request.jwt.claims',$1,true)", [uid ? JSON.stringify({ sub: uid }) : ""]); await db.query("set local role " + (uid ? "authenticated" : "anon"));
    const r = await db.query(sql, args); await db.query("reset role"); await db.query("select set_config('request.jwt.claims','',true)"); await db.query("release savepoint s"); return r;
  } catch (e) { await db.query("rollback to savepoint s"); return { error: e.message, rowCount: 0, rows: [] }; }
}
const t = (name, ok) => { n++; if (!ok) bad++; console.log((ok ? "PASS " : "FAIL ") + name); };
const denied = (r) => !!r.error || r.rowCount === 0;
t("second bootstrap is refused", !!(await db.query("savepoint b").then(() => db.query("select bootstrap_super_admin('reader@t.in')")).catch((e) => e)).message); await db.query("rollback to savepoint b");
await as(boss, "select set_user_role($1,'editor')", [ed]); await as(boss, "select set_user_role($1,'author')", [au]); await as(boss, "select set_user_role($1,'author')", [au2]);
t("roles are assigned by the super admin", (await db.query("select count(*)::int c from user_roles")).rows[0].c === 4);
const art = async (uid, slug, st = "draft", at = null) => as(uid, "insert into articles(title,slug,status,published_at,content) values($1,$1,$2,$3,'{\"type\":\"doc\",\"content\":[{\"type\":\"text\",\"text\":\"secretbody\"}]}') returning id,created_by,is_featured", [slug, st, at]);
const draft = (await art(au, "au-draft")).rows[0], live = (await art(ed, "live", "published")).rows[0], sched = (await art(ed, "later", "scheduled", new Date(Date.now() + 864e5))).rows[0];
t("author creates a draft in their own name", draft?.created_by === au); t("editor publishes", !!live); t("editor schedules", !!sched);
t("author cannot insert a published article", denied(await art(au, "sneaky", "published")));
t("author cannot publish their draft", denied(await as(au, "update articles set status='published' where id=$1 returning id", [draft.id])));
t("author cannot feature their draft", (await as(au, "update articles set is_featured=true where id=$1 returning is_featured", [draft.id])).rows[0]?.is_featured === false);
t("author cannot edit a live article", denied(await as(au, "update articles set title='x' where id=$1 returning id", [live.id])));
t("author cannot see or edit another author's draft", denied(await as(au2, "select id from articles where id=$1", [draft.id])) && denied(await as(au2, "update articles set title='x' where id=$1 returning id", [draft.id])));
t("author cannot tag another author's draft", denied(await as(au2, "select set_article_tags($1,array['x'],array['x'])", [draft.id])));
t("author cannot delete articles", denied(await as(au, "delete from articles where id=$1 returning id", [draft.id])));
t("nobody can set the view counter", !!(await as(boss, "update articles set view_count=9999 where id=$1", [live.id])).error);
for (const [who, id] of [["visitor", null], ["reader", reader]]) {
  t(`${who} reads the live article`, (await as(id, "select id,title from articles where slug='live'")).rowCount === 1);
  t(`${who} cannot read drafts or scheduled articles`, denied(await as(id, "select id from articles where slug in ('au-draft','later')")) && (await as(id, "select get_article('later') r")).rows[0]?.r === null && (await as(id, "select search_articles('au-draft') r")).rows[0].r.total === 0);
  t(`${who} cannot write articles, categories, settings, sections`, denied(await as(id, "insert into articles(title,slug) values('h','h')")) && denied(await as(id, "update articles set title='h' returning id")) && denied(await as(id, "insert into categories(name,slug) values('h','h')")) && denied(await as(id, "update website_settings set value='{}' returning key")) && denied(await as(id, "update homepage_sections set is_enabled=false returning id")) && denied(await as(id, "delete from pages returning id")));
  for (const x of ["user_roles", "activity_logs", "newsletter_subscribers", "article_views", "notifications", "media", "article_revisions"]) t(`${who} sees nothing in ${x}`, denied(await as(id, `select * from ${x}`)));
  t(`${who} cannot call admin functions`, !!(await as(id, "select set_user_role($1,'super_admin')", [reader])).error && !!(await as(id, "select dashboard_stats()")).error && !!(await as(id, "select analytics(7)")).error && !!(await as(id, "select bootstrap_super_admin('reader@t.in')")).error && !!(await as(id, "select set_user_status($1,'blocked')", [boss])).error);
}
t("visitor cannot read internal article columns", !!(await as(null, "select created_by from articles")).error);
t("visitor cannot read profiles", denied(await as(null, "select * from profiles")));
t("reader sees only their own profile", (await as(reader, "select id from profiles")).rows.every((r) => r.id === reader));
t("reader cannot give themselves a role", denied(await as(reader, "insert into user_roles(user_id,role) values($1,'super_admin')", [reader])));
t("reader cannot change their status or email", !!(await as(reader, "update profiles set status='active' where id=$1", [reader])).error && !!(await as(reader, "update profiles set email='x' where id=$1", [reader])).error);
t("reader edits own name", (await as(reader, "update profiles set full_name='R' where id=$1 returning id", [reader])).rowCount === 1);
t("reader cannot edit another profile", denied(await as(reader, "update profiles set full_name='R' where id=$1 returning id", [other])));
t("reader saves a bookmark", !(await as(reader, "insert into bookmarks(user_id,article_id) values($1,$2)", [reader, live.id])).error);
t("reader cannot save for or see someone else", !!(await as(reader, "insert into bookmarks(user_id,article_id) values($1,$2)", [other, live.id])).error && denied(await as(other, "select * from bookmarks")));
t("editor cannot change settings, menus or roles", denied(await as(ed, "update website_settings set value='{}' returning key")) && denied(await as(ed, "delete from navigation_items returning id")) && !!(await as(ed, "select set_user_role($1,'super_admin')", [ed])).error);
t("editor cannot read reader emails", denied(await as(ed, "select email from profiles where id=$1", [reader])));
t("nobody edits the activity log", !!(await as(boss, "delete from activity_logs")).error && !!(await as(boss, "update activity_logs set label='x'")).error);
t("last super admin cannot be removed", !!(await as(boss, "select set_user_role($1,null)", [boss])).error);
await as(boss, "select set_user_status($1,'blocked')", [au]);
t("blocked author loses access at once", denied(await as(au, "update articles set title='x' where id=$1 returning id", [draft.id])) && denied(await art(au, "after-block")));
t("storage: visitor and reader cannot upload to media", !!(await as(null, "insert into storage.objects(bucket_id,name) values('media','a')")).error && !!(await as(reader, "insert into storage.objects(bucket_id,name) values('media','a')")).error);
t("storage: reader uploads only to their own avatar folder", !(await as(reader, "insert into storage.objects(bucket_id,name) values('avatars',$1)", [reader + "/a.webp"])).error && !!(await as(reader, "insert into storage.objects(bucket_id,name) values('avatars',$1)", [other + "/a.webp"])).error);
const off = (await db.query("select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where nspname='public' and relkind='r' and not relrowsecurity")).rows; t("every table has RLS on", off.length === 0);
await db.query("rollback"); await db.end(); console.log(`${n - bad} of ${n} passed`); assert.equal(bad, 0);
