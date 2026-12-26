import { NextResponse, type NextRequest } from "next/server";
import { userDb } from "@/lib/supabase";
import { getSite, siteUrl } from "@/lib/site";

// Finishes email confirmation and password reset links.
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams, base = await siteUrl((await getSite()).settings), want = q.get("next") ?? "/account", next = /^\/(?![/\\])/.test(want) ? want : "/account";
  const db = await userDb(), code = q.get("code"), hash = q.get("token_hash"), type = q.get("type");
  let user = null;
  if (code) user = (await db.auth.exchangeCodeForSession(code)).data.user;
  else if (hash && (type === "recovery" || type === "email" || type === "signup")) user = (await db.auth.verifyOtp({ token_hash: hash, type })).data.user;
  if (!user) return NextResponse.redirect(`${base}/login?link=expired`);
  const { data } = await db.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  const res = NextResponse.redirect(base + next);
  res.cookies.set("np_name", (data?.full_name || user.email || "Account").slice(0, 60), { path: "/", sameSite: "lax", maxAge: 31536000 });
  return res;
}
