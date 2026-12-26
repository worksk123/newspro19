"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { forgot, login, register, resetPassword, updateProfile, type FormState } from "@/app/actions/auth";
import { clearHistory, toggleBookmark } from "@/app/actions/reader";
import { upload } from "@/lib/upload";

export function Note({ s }: { s: FormState }) {
  return <div role="status" aria-live="polite">{s?.error ? <p className="border-l-4 border-danger bg-surface p-3 text-danger">{s.error}</p> : s?.done ? <p className="border-l-4 border-[#1B7F4B] bg-surface p-3">{s.done}</p> : null}</div>;
}
export const Field = ({ label, hint, ...p }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => <label className="grid gap-1.5 font-semibold">{label}<input {...p} className="field font-normal" />{hint ? <span className="text-[.92rem] font-normal text-muted">{hint}</span> : null}</label>;

export function LoginForm({ next, admin, notice }: { next?: string; admin?: boolean; notice?: string }) {
  const [s, act, busy] = useActionState(login, notice ? { error: notice } : null);
  return (
    <form action={act} className="grid gap-5"><input type="hidden" name="next" value={next ?? ""} /><input type="hidden" name="area" value={admin ? "admin" : ""} />
      <Note s={s} />
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={s?.email} /><Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <button disabled={busy} className="btn btn-primary">{busy ? "Signing in…" : "Sign in"}</button>
      <p className="flex flex-wrap justify-between gap-3"><Link href="/forgot-password" className="text-link underline">Forgot password?</Link>{admin ? null : <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-link underline">Create an account</Link>}</p>
    </form>
  );
}
export function RegisterForm({ next }: { next?: string }) {
  const [s, act, busy] = useActionState(register, null);
  return (
    <form action={act} className="grid gap-5"><input type="hidden" name="next" value={next ?? ""} /><Note s={s} />
      {s?.done ? null : <><Field label="Full name" name="full_name" autoComplete="name" required maxLength={120} defaultValue={s?.name} /><Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={s?.email} /><Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters." /><button disabled={busy} className="btn btn-primary">{busy ? "Creating…" : "Create account"}</button></>}
      <p>Already registered? <Link href="/login" className="text-link underline">Sign in</Link></p>
    </form>
  );
}
export function ForgotForm() { const [s, act, busy] = useActionState(forgot, null); return <form action={act} className="grid gap-5"><Note s={s} />{s?.done ? null : <><Field label="Email" name="email" type="email" autoComplete="email" required /><button disabled={busy} className="btn btn-primary">Send reset link</button></>}</form>; }
export function PasswordForm() { const [s, act, busy] = useActionState(resetPassword, null); return <form action={act} className="grid gap-5"><Note s={s} />{s?.done ? <Link href="/account" className="btn btn-line">Go to your account</Link> : <><Field label="New password" name="password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters." /><Field label="Repeat new password" name="confirm" type="password" autoComplete="new-password" required /><button disabled={busy} className="btn btn-primary">Change password</button></>}</form>; }
export function ProfileForm({ name, email, avatar }: { name: string; email: string; avatar: string | null }) {
  const [s, act, busy] = useActionState(updateProfile, null), [pic, setPic] = useState(avatar), [note, setNote] = useState<FormState>(null), file = useRef<HTMLInputElement>(null), router = useRouter();
  return (
    <div className="grid gap-6">
      <div className="flex items-center gap-5">
        {pic ? <img src={pic} alt="Your profile picture" className="size-20 rounded-full object-cover" /> : <span aria-hidden className="grid size-20 place-items-center rounded-full bg-primary font-head text-3xl font-bold text-on-primary">{(name || email)[0]?.toUpperCase()}</span>}
        <div><button type="button" className="btn btn-line btn-sm" onClick={() => file.current?.click()}>Change picture</button><p className="mt-1 text-[.92rem] text-muted">JPG, PNG or WebP.</p></div>
        <input ref={file} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setNote(null); const r = await upload<{ url: string }>(f, { kind: "avatar" }); if (r.ok) { setPic(r.data!.url); setNote({ done: "Your picture is updated." }); router.refresh(); } else setNote({ error: r.error }); }} />
      </div>
      <form action={act} className="grid gap-5"><Note s={note ?? s} /><Field label="Full name" name="full_name" required defaultValue={name} maxLength={120} /><Field label="Email" value={email} readOnly disabled /><button disabled={busy} className="btn btn-primary justify-self-start">Save profile</button></form>
    </div>
  );
}
export function RemoveButton({ id, kind }: { id?: string; kind: "saved" | "history" }) {
  const router = useRouter(), [busy, setBusy] = useState(false);
  return <button type="button" disabled={busy} className="btn btn-line btn-sm" onClick={async () => { setBusy(true); kind === "saved" ? await toggleBookmark(id!, false) : await clearHistory(id); router.refresh(); setBusy(false); }}>{id ? "Remove" : "Clear history"}</button>;
}
