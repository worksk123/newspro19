import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Renews sign-in cookies before private pages render. Pages and actions still check access themselves.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) {
    const db = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      cookieOptions: { httpOnly: true, sameSite: "lax", path: "/", secure: request.nextUrl.protocol === "https:" },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach((c) => request.cookies.set(c.name, c.value));
          response = NextResponse.next({ request });
          list.forEach((c) => response.cookies.set(c.name, c.value, c.options));
        },
      },
    });
    await db.auth.getSession();
  }
  response.headers.set("cache-control", "private, no-store");
  return response;
}
export const config = { matcher: ["/admin/:path*", "/admin", "/account/:path*", "/account"] };
