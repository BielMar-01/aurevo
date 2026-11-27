import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Dinheiro" };

export default function MoneyPage() {
  return (
    <>
      <PageHeader title="Dinheiro" />
      <EmptyState>Em construção: contas, lançamentos e quem me deve.</EmptyState>
    </>
  );
}
