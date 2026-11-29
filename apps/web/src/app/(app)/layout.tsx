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
        <main className="mx-auto w-full max-w-[1120px] px-4 py-6 sm:px-6 lg:px-10">{children}</main>
      </div>
    </>
  );
}
