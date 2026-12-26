"use server";
import { getMe, sameOrigin } from "@/lib/auth";
import { userDb } from "@/lib/supabase";
import type { Result } from "@/lib/types";

const uuid = /^[0-9a-f-]{36}$/i;
/** Records the read for the signed-in person and says whether the article is saved. */
export async function readerState(articleId: string): Promise<{ saved: boolean }> {
  const me = uuid.test(articleId) ? await getMe() : null;
  if (!me) return { saved: false };
  const db = await userDb();
  const [{ data }] = await Promise.all([
    db.from("bookmarks").select("article_id").eq("user_id", me.id).eq("article_id", articleId).maybeSingle(),
    db.from("reading_history").upsert({ user_id: me.id, article_id: articleId, read_at: new Date().toISOString() }, { onConflict: "user_id,article_id" }),
  ]);
  return { saved: !!data };
}
export async function toggleBookmark(articleId: string, save: boolean): Promise<Result> {
  await sameOrigin();
  const me = uuid.test(articleId) ? await getMe() : null;
  if (!me) return { ok: false, error: "Sign in to save articles." };
  const db = await userDb();
  const { error } = save
    ? await db.from("bookmarks").upsert({ user_id: me.id, article_id: articleId }, { onConflict: "user_id,article_id", ignoreDuplicates: true })
    : await db.from("bookmarks").delete().eq("user_id", me.id).eq("article_id", articleId);
  return error ? { ok: false, error: "Could not update your saved articles." } : { ok: true };
}
export async function clearHistory(articleId?: string): Promise<Result> {
  await sameOrigin();
  const me = await getMe(); if (!me) return { ok: false, error: "Sign in again." };
  let q = (await userDb()).from("reading_history").delete().eq("user_id", me.id);
  if (articleId) q = q.eq("article_id", articleId);
  const { error } = await q;
  return error ? { ok: false, error: "Could not clear your history." } : { ok: true };
}
