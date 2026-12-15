import { Dumbbell, Settings, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Avatar } from "@/components/avatar";
import { EntryModal } from "@/components/entry-modal";
import { ErrorReporter } from "@/components/error-reporter";
import { KidsLockWatcher } from "@/components/kids-lock-watcher";
import { PushResume } from "@/components/push-resume";
import { RecipeTimerBar } from "@/components/recipe-timer-bar";
import { UsageTracker } from "@/components/usage-tracker";
import { UndoToast } from "@/components/undo-toast";
import { supabaseEnv } from "@/lib/supabase/env";

// Tudo daqui é de quem está conectado: nada disto entra nas buscas.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const demo = !supabaseEnv();

  return (
    <>
      <KidsLockWatcher />
      <PushResume publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY} />
      {!demo && <ErrorReporter />}
      {!demo && <UsageTracker />}
      <AppNav />
      <UndoToast />
      <RecipeTimerBar />
      <EntryModal />
      <div className="pb-26 sm:pb-0 sm:pl-(--menu-width)">
        {demo && (
          <p role="status" className="bg-info-soft px-4 py-2 text-center text-[0.8125rem] text-info">
            Modo demonstração: os dados são de exemplo e nada é salvo.
          </p>
        )}
        {/* No celular, a barra de baixo não tem lugar para Treinos, Espaços, Configurações nem Perfil. */}
        <div className="flex flex-wrap justify-end gap-1.5 px-4 pt-3 sm:hidden">
          <Link
            href="/treinos"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line bg-surface-200 px-3 font-semibold shadow-sm"
          >
            <Dumbbell aria-hidden className="size-5" strokeWidth={1.75} />
            Treinos
          </Link>
          <Link
            href="/espacos"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line bg-surface-200 px-3 font-semibold shadow-sm"
          >
            <Users aria-hidden className="size-5" strokeWidth={1.75} />
            Espaços
          </Link>
          <Link
            href="/configuracoes"
            aria-label="Configurações"
            className="flex size-11 items-center justify-center rounded-md border border-line bg-surface-200 shadow-sm"
          >
            <Settings aria-hidden className="size-5" strokeWidth={1.75} />
          </Link>
          <Link href="/perfil" aria-label="Perfil" className="rounded-full">
            <Avatar />
          </Link>
        </div>
        <main className="mx-auto w-full max-w-[1120px] px-4 pt-3 pb-6 sm:px-6 sm:pt-6 lg:px-10">
          {children}
        </main>
      </div>
    </>
  );
}
