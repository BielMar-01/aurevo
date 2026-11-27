import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Lançar" };

export default function LaunchPage() {
  return (
    <>
      <PageHeader title="Lançar" />
      <EmptyState>Em construção: registrar gastos, tarefas e itens de lista.</EmptyState>
    </>
  );
}
