import { ArrowRight, CalendarDays, Dumbbell, ListTodo, Target, Users, UsersRound, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AREAS } from "@/lib/marketing";

export const metadata: Metadata = {
  title: "O que o Aurevo faz",
  description: "Tarefas, hábitos, dinheiro, treinos, agenda, casal, família e grupos: conheça cada área do Aurevo.",
  alternates: { canonical: "/o-que-faz" },
};

const ICONS = { tarefas: ListTodo, habitos: Target, dinheiro: Wallet, treinos: Dumbbell, agenda: CalendarDays, "casal-e-familia": Users, grupos: UsersRound } as const;

export default function WhatItDoesPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="font-display text-[40px] leading-[44px] font-semibold text-balance sm:text-5xl">O que o Aurevo faz</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-muted text-pretty">
        Sete áreas que funcionam juntas. Use só as que precisar: o resto fica fora do caminho.
      </p>
      <ul className="stagger mt-6 grid gap-4 sm:grid-cols-2">
        {AREAS.map((area) => {
          const Icon = ICONS[area.slug as keyof typeof ICONS];
          return (
            <li key={area.slug}>
              <Link href={`/o-que-faz/${area.slug}`} className="card card-lift block h-full">
                <Icon aria-hidden className="size-7 text-brand" strokeWidth={1.75} />
                <h2 className="mt-2 font-display text-2xl font-semibold">{area.name}</h2>
                <p className="mt-1 text-ink-muted">{area.short}</p>
                <span className="mt-2 inline-flex items-center gap-1 font-semibold text-brand">
                  Conhecer <ArrowRight aria-hidden className="size-4" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-8">
        <Link href="/cadastrar" className="button-primary">
          Criar conta
        </Link>
      </div>
    </div>
  );
}
