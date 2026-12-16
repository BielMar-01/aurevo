/**
 * Esqueleto de carregamento: o desenho de cartões e linhas no lugar do conteúdo, para a tela não
 * "pular" quando os dados chegam. Anuncia "Carregando" uma vez para leitor de tela; a animação
 * respeita o movimento reduzido (regra global em globals.css).
 */
function Bar({ className }: { className: string }) {
  return <span aria-hidden className={`block animate-pulse rounded-md bg-surface-300 ${className}`} />;
}

export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div className="card" aria-hidden>
      <Bar className="h-7 w-2/5" />
      <div className="mt-3 flex flex-col gap-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Bar className="size-8 shrink-0 rounded-full" />
            <Bar className={`h-5 ${i % 2 ? "w-3/5" : "w-4/5"}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Uma tela inteira em carregamento: dois cartões. */
export function ScreenSkeleton({ cards = 2 }: { cards?: number }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <span className="sr-only">Carregando…</span>
      {Array.from({ length: cards }, (_, i) => (
        <SkeletonCard key={i} rows={i === 0 ? 4 : 3} />
      ))}
    </div>
  );
}
