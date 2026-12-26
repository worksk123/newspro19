"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getMe, limited, sameOrigin } from "@/lib/auth";
import { userDb } from "@/lib/supabase";
import { getSite, siteUrl } from "@/lib/site";

export type FormState = { error?: string; done?: string; email?: string; name?: string } | null;
const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);
const password = z.string().min(8, "Use at least 8 characters for the password.").max(72, "Use at most 72 characters for the password.");
const back = (v: unknown) => (typeof v === "string" && /^\/(?![/\\])/.test(v) ? v : "/account");
const issue = (e: z.ZodError) => e.issues[0].message;
const slow = "Too many tries. Wait a minute and try again.";

async function remember(name: string) {
  // Only a display hint for the header. It grants nothing.
  (await cookies()).set("np_name", name.slice(0, 60) || "Account", { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365, secure: process.env.NODE_ENV === "production" });
}
export async function login(_: FormState, f: FormData): Promise<FormState> {
  await sameOrigin();
  const p = z.object({ email, password: z.string().min(1, "Enter your password.") }).safeParse(Object.fromEntries(f)), typed = String(f.get("email") ?? "");
  if (!p.success) return { error: issue(p.error), email: typed };
  if (await limited("AUTH_LIMITER", "login:" + p.data.email)) return { error: slow, email: typed };
  const db = await userDb(), { data, error } = await db.auth.signInWithPassword(p.data);
  if (error) return { email: typed, error: error.code === "email_not_confirmed" ? "Confirm your email first. Open the link we sent you." : error.code === "user_banned" ? "This account is blocked. Contact the newsroom." : error.status === 429 ? slow : "The email or password is not right." };
  const { data: me } = await db.from("user_admin").select("full_name,status,role").eq("id", data.user.id).maybeSingle();
  if (!me || me.status !== "active") { await db.auth.signOut(); return { error: "This account is blocked. Contact the newsroom.", email: typed }; }
  const admin = f.get("area") === "admin";
  if (admin && !me.role) { await db.auth.signOut(); return { error: "This account does not have newsroom access.", email: typed }; }
  await remember(me.full_name || data.user.email || "");
  redirect(admin ? "/admin" : back(f.get("next")));
}
export async function register(_: FormState, f: FormData): Promise<FormState> {
  await sameOrigin();
  const typed = { email: String(f.get("email") ?? ""), name: String(f.get("full_name") ?? "") };
  const p = z.object({ full_name: z.string().trim().min(2, "Enter your full name.").max(120), email, password }).safeParse(Object.fromEntries(f));
  if (!p.success) return { error: issue(p.error), ...typed };
  if (await limited("AUTH_LIMITER", "register")) return { error: slow, ...typed };
  const base = await siteUrl((await getSite()).settings);
  const { data, error } = await (await userDb()).auth.signUp({ email: p.data.email, password: p.data.password, options: { data: { full_name: p.data.full_name }, emailRedirectTo: `${base}/auth/callback?next=/account` } });
  if (error) return { ...typed, error: error.code === "user_already_exists" ? "An account already uses this email. Sign in instead." : error.code === "weak_password" ? "Choose a stronger password." : error.status === 429 ? "The email service is busy. Try again in an hour." : error.message };
  if (!data.session) return { done: `We sent a confirmation link to ${p.data.email}. Open it to finish creating your account. If you already have an account, sign in instead.` };
  await remember(p.data.full_name);
  redirect(back(f.get("next")));
}
export async function logout(f: FormData) {
  await sameOrigin();
  await (await userDb()).auth.signOut({ scope: "local" });
  (await cookies()).delete("np_name");
  redirect(f.get("area") === "admin" ? "/admin/login" : "/");
}
export async function forgot(_: FormState, f: FormData): Promise<FormState> {
  await sameOrigin();
  const p = email.safeParse(f.get("email")); if (!p.success) return { error: issue(p.error) };
  if (await limited("AUTH_LIMITER", "forgot")) return { error: slow };
  const base = await siteUrl((await getSite()).settings);
  const { error } = await (await userDb()).auth.resetPasswordForEmail(p.data, { redirectTo: `${base}/auth/callback?next=/reset-password` });
  if (error?.status === 429) return { error: "Too many reset emails were requested. Try again in an hour." };
  return { done: `If an account uses ${p.data}, a reset link is on its way. Open it in this browser.` };
}
export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  await sameOrigin();
  const p = password.safeParse(f.get("password")); if (!p.success) return { error: issue(p.error) };
  if (f.get("password") !== f.get("confirm")) return { error: "The two passwords do not match." };
  const me = await getMe(); if (!me) return { error: "This reset link has expired. Request a new one." };
  const { error } = await (await userDb()).auth.updateUser({ password: p.data });
  if (error) return { error: error.code === "same_password" ? "Choose a password you have not used before." : error.code === "reauthentication_needed" ? "Sign out, sign in again, then change your password." : error.message };
  await remember(me.full_name || me.email);
  return { done: "Your password is changed." };
}
export async function updateProfile(_: FormState, f: FormData): Promise<FormState> {
  await sameOrigin();
  const me = await getMe(); if (!me) return { error: "Your session ended. Sign in again." };
  const n = z.string().trim().min(2, "Enter your full name.").max(120).safeParse(f.get("full_name")); if (!n.success) return { error: issue(n.error) };
  const { error } = await (await userDb()).from("profiles").update({ full_name: n.data }).eq("id", me.id);
  if (error) return { error: "Could not save your name." };
  await remember(n.data);
  return { done: "Your profile is saved." };
}
