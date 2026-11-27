import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="text-center">
        <Logo />
        <p className="mt-2 text-ink-muted">Sua vida com mais clareza.</p>
      </div>
      {children}
    </main>
  );
}
