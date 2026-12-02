import type { Metadata } from "next";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Sem conexão", robots: { index: false, follow: false } };

/** Mostrada pelo service worker quando uma tela não está disponível sem rede. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Logo />
      <h1 className="font-display text-2xl font-semibold">Sem conexão</h1>
      <p className="text-ink-muted">Esta tela precisa de internet. Hoje, Tarefas, Listas e Hábitos continuam funcionando.</p>
      {/* Navegação completa, para o service worker entregar a tela salva. */}
      <a href="/hoje" className="button-primary">
        Ir para Hoje
      </a>
    </main>
  );
}
