import { publicDb } from "@/lib/supabase";
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80);
  const { data } = await publicDb().rpc("search_suggest", { p_q: q });
  return Response.json(data ?? [], { headers: { "cache-control": "public, max-age=60" } });
}
