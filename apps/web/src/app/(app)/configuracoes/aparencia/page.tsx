import type { Metadata } from "next";
import { MotionChooser } from "@/components/motion-chooser";
import { TextSizeChooser } from "@/components/text-size-chooser";
import { ThemeChooser } from "@/components/theme-chooser";
import { SettingsPage } from "../parts";

export const metadata: Metadata = { title: "Aparência" };

export default function AppearancePage() {
  return (
    <SettingsPage title="Aparência">
      <section className="card">
        <h2 className="font-display text-2xl font-semibold">Tema</h2>
        <p className="mt-1 mb-3 text-ink-muted">
          Vale para este aparelho. Automático acompanha o tema do celular ou do computador.
        </p>
        <ThemeChooser />
        <p className="mt-3 hidden text-[0.8125rem] text-ink-muted lg:block">
          Para recolher o menu lateral, use “Fechar menu”, no pé dele.
        </p>
      </section>
      <section className="card">
        <h2 className="font-display text-2xl font-semibold">Tamanho do texto</h2>
        <p className="mt-1 mb-3 text-ink-muted">Aumenta as letras e o espaço em volta. Vale para este aparelho.</p>
        <TextSizeChooser />
      </section>
      <section className="card">
        <h2 className="font-display text-2xl font-semibold">Animações</h2>
        <p className="mt-1 mb-3 text-ink-muted">
          Automático segue o pedido de menos movimento do seu aparelho. Reduzidas tira as animações; Ligadas as mantém mesmo
          que o aparelho peça menos.
        </p>
        <MotionChooser />
      </section>
    </SettingsPage>
  );
}
