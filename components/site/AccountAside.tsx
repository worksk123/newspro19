const points = [["Save articles", "Keep stories to read later, on any device."], ["Reading history", "Find something you read last week."], ["Free to read", "Every article stays open without an account."]];
export function AccountAside() {
  return <aside className="band flex flex-col justify-end p-6 sm:p-10 max-lg:hidden"><h2 className="text-[1.9rem] font-extrabold !leading-tight">Your own copy of the news</h2><dl className="mt-7 grid gap-4">{points.map(([t, d]) => <div key={t} className="border-t border-line pt-4"><dt className="font-semibold">{t}</dt><dd className="text-muted">{d}</dd></div>)}</dl></aside>;
}
