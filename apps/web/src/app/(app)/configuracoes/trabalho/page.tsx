import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { WorkHoursForm } from "./work-hours-form";

export const metadata: Metadata = { title: "Expediente" };

export default function WorkHoursPage() {
  return (
    <>
      <PageHeader title="Expediente" subtitle="Quando você está no trabalho." />
      <div className="mx-auto max-w-2xl">
        <p className="mb-4 text-ink-muted">
          Com o expediente ligado, Hoje, Tarefas, Hábitos e o resumo abrem em <b>Trabalho</b> nos dias e horários
          marcados e em <b>Pessoal</b> fora deles. Se você tocar em outra área, ela vale até o fim do dia. A escolha
          fica só neste aparelho.
        </p>
        <WorkHoursForm />
      </div>
    </>
  );
}
