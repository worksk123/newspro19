import { publicDb } from "@/lib/supabase";
export const metadata = { title: "Unsubscribe", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string; confirm?: string }> }) {
  const { token = "", confirm } = await searchParams, valid = /^[0-9a-f-]{36}$/i.test(token);
  const done = valid && confirm ? (await publicDb().rpc("unsubscribe_newsletter", { p_token: token })).data : null;
  return <div className="wrap py-16"><h1 className="text-[2rem] font-extrabold">{done ? "You are unsubscribed" : "Unsubscribe from the newsletter"}</h1>{done ? <p className="mt-3">You will not get any more newsletters from us.</p> : valid && done === null ? <form className="mt-5"><input type="hidden" name="token" value={token} /><button name="confirm" value="1" className="btn btn-primary">Unsubscribe</button></form> : <p className="mt-3">This link is not valid. Use the link at the end of a newsletter email.</p>}</div>;
}
