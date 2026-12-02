import { Bell, Database, House, ListPlus, Palette, SunMoon, UserRound, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { SignOutButton } from "@/components/sign-out-button";
import { SettingsLinks } from "./parts";

export const metadata: Metadata = { title: "Configurações" };

const GROUPS = [
  {
    title: "O app do seu jeito",
    links: [
      { href: "/configuracoes/hoje", title: "Tela Hoje", text: "O que aparece nela.", icon: House },
      { href: "/configuracoes/periodos", title: "Períodos do dia", text: "Separar por manhã, tarde e noite.", icon: SunMoon },
      { href: "/configuracoes/aparencia", title: "Aparência", text: "Tema claro, escuro ou automático.", icon: Palette },
      { href: "/configuracoes/novos-itens", title: "Itens novos", text: "Se nascem só seus ou compartilhados.", icon: ListPlus },
    ],
  },
  {
    title: "Dinheiro e avisos",
    links: [
      { href: "/configuracoes/dinheiro", title: "Dinheiro", text: "Dinheiro livre, alertas e categorias.", icon: Wallet },
      { href: "/avisos", title: "Avisos", text: "Lembretes, resumo e horário de silêncio.", icon: Bell },
    ],
  },
  {
    title: "Você",
    links: [
      { href: "/perfil", title: "Perfil", text: "Foto, nome e dias ativos.", icon: UserRound },
      { href: "/configuracoes/conta", title: "Conta e dados", text: "Baixar, falhas do app e excluir a conta.", icon: Database },
    ],
  },
];

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Configurações" />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        {GROUPS.map((group) => (
          <section key={group.title} aria-label={group.title} className="card py-2">
            <SettingsLinks links={group.links} />
          </section>
        ))}
        <SignOutButton />
      </div>
    </>
  );
}
