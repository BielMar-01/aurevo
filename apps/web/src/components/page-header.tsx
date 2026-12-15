import { ScreenSkeleton } from "./skeleton";

export function PageHeader({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-4">
      <h1 className="font-display text-[42px] leading-[46px] font-semibold lg:text-5xl">{title}</h1>
      {aside && <div className="pb-1 text-[0.8125rem] text-ink-muted">{aside}</div>}
    </header>
  );
}

/** Estado vazio de uma área ainda sem conteúdo. */
export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="card text-ink-muted">{children}</p>;
}

/** O que a tela mostra enquanto lê o aparelho, ou quando ele ainda não tem dados. */
export function NoDataState({ loading }: { loading: boolean }) {
  return loading ? (
    <ScreenSkeleton />
  ) : (
    <EmptyState>Ainda não há dados neste aparelho. Conecte-se uma vez para carregar.</EmptyState>
  );
}
