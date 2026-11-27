export function PageHeader({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <header className="mb-6 flex items-center justify-between gap-4">
      <h1 className="font-display text-[32px] leading-[38px] font-bold lg:text-[40px] lg:leading-[44px] lg:font-extrabold">
        {title}
      </h1>
      {aside && <div className="text-[13px] text-ink-muted">{aside}</div>}
    </header>
  );
}

/** Estado vazio de uma área ainda sem conteúdo. */
export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="card text-ink-muted">{children}</p>;
}
