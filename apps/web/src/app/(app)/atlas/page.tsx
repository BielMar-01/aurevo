import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { AtlasScreen } from "./atlas-screen";

export const metadata: Metadata = { title: "Atlas" };

export default function AtlasPage() {
  return (
    <>
      <PageHeader title="Pequenas" accent="ilustrações" subtitle="Escolha um desenho para ver de perto, guardar ou baixar o SVG." />
      <AtlasScreen />
    </>
  );
}
