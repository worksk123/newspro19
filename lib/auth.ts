import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "cloudflare:workers";
import { userDb } from "./supabase";
import type { Role } from "./types";

export type Me = { id: string; email: string; full_name: string; avatar_url: string | null; status: string; created_at: string; role: Role | null };

/** The signed-in person, confirmed with Supabase and with their role read from the database. */
export const getMe = cache(async (): Promise<Me | null> => {
  const db = await userDb();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await db.from("user_admin").select("id,email,full_name,avatar_url,status,created_at,role").eq("id", data.user.id).maybeSingle();
  return p && p.status === "active" ? (p as Me) : null;
});

const rank: Record<Role, number> = { author: 1, editor: 2, super_admin: 3 };
export const can = (me: Me | null, min: Role) => !!me?.role && rank[me.role] >= rank[min];

/** For admin pages. */
export async function staffPage(min: Role = "author") {
  const me = await getMe();
  if (!me?.role) redirect("/admin/login");
  if (!can(me, min)) redirect("/admin?denied=1");
  return me as Me & { role: Role };
}

/** For changes: same-site request, signed in, and allowed. */
export async function sameOrigin() {
  const h = await headers(), origin = h.get("origin"), host = h.get("host");
  if (origin && new URL(origin).host !== host) throw new Error("This request came from another website and was refused.");
}
export async function staffAction(min: Role = "author") {
  await sameOrigin();
  const me = await getMe();
  if (!me?.role) throw new Error("Your session ended. Sign in again.");
  if (!can(me, min)) throw new Error("Your role does not allow this.");
  return me as Me & { role: Role };
}
export async function limited(name: "AUTH_LIMITER" | "UPLOAD_LIMITER", key: string) {
  const rl = (env as any)[name];
  if (!rl) return false;
  const h = await headers();
  const { success } = await rl.limit({ key: `${h.get("cf-connecting-ip") ?? ""}:${key}` });
  return !success;
}
/** Turns database errors into something a person can act on. */
export function say(e: any): string {
  const m = String(e?.message ?? e);
  if (e?.code === "23505") return m.includes("slug") ? "That web address is already used. Choose another." : "That already exists.";
  if (e?.code === "42501" || /row-level security|permission denied/.test(m)) return /row-level|permission denied/.test(m) ? "Your role does not allow this." : m;
  if (e?.code === "23514" && m.includes("check constraint")) return m.includes("slug") ? "That web address is reserved or contains characters that are not allowed." : "One of the values is not allowed.";
  return m;
}
