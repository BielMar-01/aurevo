import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** A pessoa conectada é administradora? Só o banco sabe; qualquer falha vale como "não". */
export async function isAdmin(supabase: SupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_admin");
  return !error && data === true;
}

/**
 * Guarda das telas de administração: quem não é administrador recebe "não encontrado", como se a
 * tela não existisse. O banco confere o papel de novo em cada função que o painel chama.
 */
export async function requireAdmin(): Promise<SupabaseClient> {
  await connection();
  const supabase = await createClient();
  if (!supabase) notFound();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims || !(await isAdmin(supabase))) notFound();
  // O painel só abre para quem passou pela verificação em duas etapas. O banco confere de novo.
  if (data.claims.aal !== "aal2") {
    const { data: factors } = await supabase.auth.mfa.listFactors();
    const enrolled = (factors?.totp ?? []).some((f) => f.status === "verified");
    redirect(enrolled ? "/verificar?proximo=/admin" : "/configuracoes/seguranca?para=admin");
  }
  return supabase;
}

export interface AdminOverview {
  accounts: number;
  new_7d: number;
  new_30d: number;
  active_7d: number;
  errors_24h: number;
  by_plan: { plan: string; name: string; accounts: number }[];
  by_status: Record<"free" | "trial" | "active" | "past_due" | "paused" | "canceled" | "courtesy", number>;
  attention: { past_due: number; ending_7d: number; unconfirmed_2d: number };
  is_owner: boolean;
  spaces: { couple: number; family: number; group: number };
}

export interface AdminReport {
  days: number;
  signups: { day: string; n: number }[];
  active: { day: string; n: number }[];
  dau: number;
  wau: number;
  mau: number;
  accounts: number;
  new_in_period: number;
  funnel: { signed_up: number; created_something: number; active_3_days: number };
  retention: { cohort: number; returned: number };
  features: { key: string; people: number; created: number }[];
  screens: { feature: string; hits: number }[];
}

export interface AdminAccount {
  id: string;
  name: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  confirmed: boolean;
  plan: string;
  status: string;
  is_admin: boolean;
}

export interface AdminPlan {
  id: string;
  name: string;
  active: boolean;
  sort: number;
  accounts: number;
}

export interface AdminError {
  source: string;
  screen: string;
  message: string;
  occurrences: number;
  people: number;
  last_at: string;
}

export const ACCOUNTS_PER_PAGE = 25;

/** Chama uma função do painel; quem não pode, ou um erro, vira "não encontrado". */
export async function adminCall<T>(supabase: SupabaseClient, fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    if (error.message.includes("not_admin")) notFound();
    throw new Error("admin_unavailable");
  }
  return data as T;
}

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const dateOnly = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

export const formatDate = (iso: string) => dateOnly.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

export const STATUS_LABEL: Record<string, string> = {
  trial: "Em teste",
  active: "Ativa",
  past_due: "Em atraso",
  canceled: "Cancelada",
  paused: "Pausada",
  courtesy: "Cortesia",
};
