import { Bell, BookOpen, Bot, Briefcase, Trash2, Database, House, Smartphone, KeyRound, ListPlus, Palette, ShieldCheck, SunMoon, UserRound, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { SignOutButton } from "@/components/sign-out-button";
import { isAdmin } from "@/lib/server/admin";
import { createClient } from "@/lib/supabase/server";
import { SettingsLinks } from "./parts";

export const metadata: Metadata = { title: "Configurações" };

const GROUPS = [
  {
    title: "O app do seu jeito",
    links: [
      { href: "/configuracoes/hoje", title: "Tela Hoje", text: "O que aparece nela.", icon: House },
      { href: "/configuracoes/trabalho", title: "Expediente", text: "Abrir em Trabalho nos seus horários.", icon: Briefcase },
      { href: "/configuracoes/periodos", title: "Períodos do dia", text: "Separar por manhã, tarde e noite.", icon: SunMoon },
      { href: "/configuracoes/aparencia", title: "Aparência", text: "Tema claro, escuro ou automático.", icon: Palette },
      { href: "/configuracoes/devocional", title: "Devocional", text: "Um versículo por dia em Hoje. Desligado por padrão.", icon: BookOpen },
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
      { href: "/configuracoes/seguranca", title: "Segurança", text: "Senha, e-mail e verificação em duas etapas.", icon: KeyRound },
      { href: "/perfil", title: "Perfil", text: "Foto, nome e dias ativos.", icon: UserRound },
      { href: "/configuracoes/conexoes-ia", title: "Conexões com IA", text: "Chaves para ligar o Claude e outras IAs à sua conta.", icon: Bot },
      { href: "/configuracoes/lixeira", title: "Lixeira", text: "Trazer de volta o que foi excluído nos últimos 30 dias.", icon: Trash2 },
      { href: "/configuracoes/conta", title: "Conta e dados", text: "Baixar, falhas do app e excluir a conta.", icon: Database },
      { href: "/baixar", title: "Aplicativo para celular", text: "Baixar para Android, ou instalar no iPhone e no computador.", icon: Smartphone },
    ],
  },
];

export default async function SettingsPage() {
  await connection();
  const supabase = await createClient();
  const admin = supabase ? await isAdmin(supabase) : false;
  return (
    <>
      <PageHeader title="Configurações" subtitle="Aparência, conta, dinheiro e o que mais for seu." />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        {GROUPS.map((group) => (
          <section key={group.title} aria-label={group.title} className="card py-2">
            <SettingsLinks links={group.links} />
          </section>
        ))}
        {admin && (
          <section aria-label="Administração" className="card py-2">
            <SettingsLinks links={[{ href: "/admin", title: "Administração", text: "Contas e planos (só leitura).", icon: ShieldCheck }]} />
          </section>
        )}
        <SignOutButton />
      </div>
    </>
  );
}
