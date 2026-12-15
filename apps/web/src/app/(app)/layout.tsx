import type { Metadata } from "next";
import { AppHeader } from "@/components/app-header";
import { AppNav } from "@/components/app-nav";
import { EntryModal } from "@/components/entry-modal";
import { ErrorReporter } from "@/components/error-reporter";
import { KidsLockWatcher } from "@/components/kids-lock-watcher";
import { MenuDialog } from "@/components/menu-dialog";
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
      <MenuDialog />
      <UndoToast />
      <RecipeTimerBar />
      <EntryModal />
      <div className="pb-26 nav:pb-0 nav:pl-(--menu-width)">
        {demo && (
          <p role="status" className="bg-info-soft px-4 py-2 text-center text-[0.8125rem] text-info">
            Modo demonstração: os dados são de exemplo e nada é salvo.
          </p>
        )}
        <AppHeader />
        <main className="mx-auto w-full max-w-[1120px] px-4 pt-3 pb-6 sm:px-6 sm:pt-6 nav:px-10">
          {children}
        </main>
      </div>
    </>
  );
}
