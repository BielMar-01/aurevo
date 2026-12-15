import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading";
import { Label } from "@/components/ui/label";

export const metadata: Metadata = { title: "Sem conexão", robots: { index: false, follow: false } };

/** Mostrada pelo service worker quando uma tela não está disponível sem rede. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Logo />
      <Card className="flex w-full flex-col items-center gap-3">
        <Label>Offline</Label>
        <Heading level={1} accent="conexão" className="!text-4xl !leading-10">
          Sem
        </Heading>
        <p className="text-ink-muted">Esta tela precisa de internet. Hoje, Tarefas, Listas e Hábitos continuam funcionando.</p>
        {/* Navegação completa, para o service worker entregar a tela salva. */}
        <a href="/hoje" className={buttonClass("primary")}>
          Ir para Hoje
        </a>
      </Card>
    </main>
  );
}
