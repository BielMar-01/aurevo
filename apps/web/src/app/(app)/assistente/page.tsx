import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Assistente" };

export default function AssistantPage() {
  return (
    <>
      <PageHeader title="Assistente" subtitle="Pergunte sobre o seu dia." />
      <EmptyState>Em construção: você escreve do seu jeito e confirma antes de salvar.</EmptyState>
    </>
  );
}
