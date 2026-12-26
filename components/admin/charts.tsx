"use client";
import { useState } from "react";
import { num } from "@/lib/format";
type Row = { label: string; views: number };
const nice = (m: number) => { if (m <= 4) return 4; const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 4, 5, 10].map((x) => x * p).find((x) => x >= m)!; };
const day = (l: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { ...o, timeZone: "UTC" }).format(new Date(l));
/** Views over time: one column per day, week or month, read against a zero baseline. */
export function Columns({ rows, unit }: { rows: Row[]; unit: "day" | "week" | "month" }) {
  const [at, setAt] = useState<number | null>(null), max = nice(Math.max(...rows.map((r) => r.views), 0)), W = 720, H = 220, L = 44, step = (W - L) / rows.length, every = Math.ceil(rows.length / 7);
  const name = (l: string) => unit === "month" ? day(l, { month: "short", year: "numeric" }) : (unit === "week" ? "Week of " : "") + day(l, { day: "numeric", month: "short" });
  return (
    <figure className="relative">
      <p className="h-6 text-[.95rem]" aria-live="polite">{at === null ? <span className="text-muted">Total views: {num(rows.reduce((s, r) => s + r.views, 0))}</span> : <><strong>{num(rows[at].views)}</strong> views, {name(rows[at].label)}</>}</p>
      <svg viewBox={`0 0 ${W} ${H + 28}`} role="img" aria-label={`Views per ${unit}`} className="w-full" onMouseLeave={() => setAt(null)}>
        {[0, 0.5, 1].map((f) => <g key={f}><line x1={L} x2={W} y1={H - f * (H - 14)} y2={H - f * (H - 14)} stroke="var(--line)" /><text x={L - 8} y={H - f * (H - 14) + 4} textAnchor="end" fontSize="13" fill="var(--muted)">{num(max * f)}</text></g>)}
        {rows.map((r, i) => { const h = (r.views / max) * (H - 14); return <g key={r.label} onMouseEnter={() => setAt(i)} onClick={() => setAt(i)}><rect x={L + i * step} y={0} width={step} height={H} fill="transparent" />{h ? <path d={`M${L + i * step + step * 0.14},${H}v${-Math.max(h - 3, 0)}q0,-3 3,-3h${Math.max(step * 0.72 - 6, 0)}q3,0 3,3v${Math.max(h - 3, 0)}z`} fill={at === i ? "var(--accent)" : "var(--link)"} /> : null}{i % every === 0 ? <text x={L + i * step + step / 2} y={H + 20} textAnchor="middle" fontSize="13" fill="var(--muted)">{day(r.label, unit === "month" ? { month: "short" } : { day: "numeric", month: "short" })}</text> : null}</g>; })}
      </svg>
      <table className="sr-only"><caption>Views per {unit}</caption><tbody>{rows.map((r) => <tr key={r.label}><th>{name(r.label)}</th><td>{r.views}</td></tr>)}</tbody></table>
    </figure>
  );
}
export function Rows({ rows, empty }: { rows: (Row & { id?: string })[]; empty: string }) {
  const max = Math.max(...rows.map((r) => r.views), 1);
  if (!rows.length) return <p className="text-muted">{empty}</p>;
  return <ul className="grid gap-3">{rows.map((r) => <li key={r.id ?? r.label}><div className="flex justify-between gap-4"><span className="line-clamp-1">{r.id ? <a href={`/admin/articles/${r.id}`} className="hover:underline">{r.label || "Untitled"}</a> : r.label}</span><strong className="tabular-nums">{num(r.views)}</strong></div><div className="mt-1 h-2 bg-surface"><div className="h-full rounded-r-sm bg-link" style={{ width: `${(r.views / max) * 100}%` }} /></div></li>)}</ul>;
}
export function Traffic({ daily, weekly, monthly }: { daily: Row[]; weekly: Row[]; monthly: Row[] }) {
  const [u, setU] = useState<"day" | "week" | "month">("day");
  return <><div role="group" aria-label="Group views by" className="mb-3 inline-flex rounded border border-line">{([["day", "Daily"], ["week", "Weekly"], ["month", "Monthly"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={u === k} onClick={() => setU(k)} className={`px-4 py-1.5 font-semibold ${u === k ? "bg-primary text-on-primary" : ""}`}>{l}</button>)}</div><Columns key={u} unit={u} rows={u === "day" ? daily : u === "week" ? weekly : monthly} /></>;
}
