import { ScreenSkeleton } from "./skeleton";
import { Heading } from "./ui/heading";
import { PageState } from "./ui/page-state";
import { Subtitle } from "./ui/subtitle";

export function PageHeader({
  title,
  accent,
  subtitle,
  aside,
}: {
  title: string;
  /** Palavra em itálico azul no fim do título ("Minhas" + "listas"). */
  accent?: string;
  /** Linha em itálico sob o título. */
  subtitle?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <header className="mb-5">
      <div className="flex flex-wrap items-end justify-between gap-x-4">
        <Heading level={1} accent={accent}>
          {title}
        </Heading>
        {aside && <div className="pb-1 text-[0.8125rem] text-ink-muted">{aside}</div>}
      </div>
      {subtitle && <Subtitle className="mt-1 !mb-0">{subtitle}</Subtitle>}
    </header>
  );
}

/** Estado vazio de uma área ainda sem conteúdo. */
export function EmptyState({ children }: { children: React.ReactNode }) {
  return <PageState kind="empty">{children}</PageState>;
}

/** O que a tela mostra enquanto lê o aparelho, ou quando ele ainda não tem dados. */
export function NoDataState({ loading }: { loading: boolean }) {
  return loading ? (
    <ScreenSkeleton />
  ) : (
    <EmptyState>Ainda não há dados neste aparelho. Conecte-se uma vez para carregar.</EmptyState>
  );
}
