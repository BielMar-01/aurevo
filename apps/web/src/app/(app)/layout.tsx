import { Users } from "lucide-react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { KidsLockWatcher } from "@/components/kids-lock-watcher";
import { PushResume } from "@/components/push-resume";
import { supabaseEnv } from "@/lib/supabase/env";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const demo = !supabaseEnv();

  return (
    <>
      <KidsLockWatcher />
      <PushResume publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY} />
      <AppNav />
      <div className="pb-24 sm:pb-0 sm:pl-24 lg:pl-[264px]">
        {demo && (
          <p role="status" className="bg-info-soft px-4 py-2 text-center text-[13px] text-info">
            Modo demonstração: os dados são de exemplo e nada é salvo.
          </p>
        )}
        {/* No celular, a barra de baixo não tem lugar para Espaços. */}
        <div className="flex justify-end px-4 pt-3 sm:hidden">
          <Link
            href="/espacos"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface-300 px-4 font-semibold"
          >
            <Users aria-hidden className="size-5" strokeWidth={1.75} />
            Espaços
          </Link>
        </div>
        <main className="mx-auto w-full max-w-[1120px] px-4 pt-3 pb-6 sm:px-6 sm:pt-6 lg:px-10">
          {children}
        </main>
      </div>
    </>
  );
}
