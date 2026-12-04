"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/admin";

type Result = { error?: string };

const MESSAGES: Record<string, string> = {
  reason_required: "Escreva o motivo, com 3 a 200 letras.",
  invalid_status: "Estado inválido.",
  invalid_plan: "Plano inválido ou fora de venda.",
  invalid_end: "A data final precisa ser no futuro.",
  not_found: "Conta não encontrada.",
  invalid_level: "Nível inválido.",
  cannot_revoke_self: "Você não pode retirar o próprio acesso.",
  free_stays: "O plano Grátis não pode sair de venda.",
  not_owner: "Só o administrador geral faz isso.",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

function fail(message: string): Result {
  const known = Object.entries(MESSAGES).find(([key]) => message.includes(key));
  return { error: known ? known[1] : "Não consegui concluir. Tente de novo." };
}

/** Teste, cortesia, pausa, reativação ou cancelamento, sempre com motivo. Fica no registro. */
export async function setSubscription(form: FormData): Promise<Result> {
  const supabase = await requireAdmin();
  const user = text(form, "user");
  if (!UUID.test(user)) return { error: MESSAGES.not_found };
  const days = Number(text(form, "days"));
  const endsAt = days > 0 && days <= 365 ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
  const { error } = await supabase.rpc("admin_set_subscription", {
    p_user: user,
    p_plan: text(form, "plan") || "free",
    p_status: text(form, "status"),
    p_reason: text(form, "reason"),
    p_ends_at: endsAt,
  });
  if (error) return fail(error.message);
  revalidatePath(`/admin/contas/${user}`);
  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin");
  return {};
}

export async function grantAdmin(form: FormData): Promise<Result> {
  const supabase = await requireAdmin();
  const { error } = await supabase.rpc("admin_grant", { p_email: text(form, "email"), p_level: text(form, "level") || "admin" });
  if (error) return fail(error.message);
  revalidatePath("/admin/administradores");
  return {};
}

export async function revokeAdmin(userId: string): Promise<Result> {
  const supabase = await requireAdmin();
  if (!UUID.test(userId)) return { error: MESSAGES.not_found };
  const { error } = await supabase.rpc("admin_revoke", { p_user: userId });
  if (error) return fail(error.message);
  revalidatePath("/admin/administradores");
  return {};
}

export async function savePlan(form: FormData): Promise<Result> {
  const supabase = await requireAdmin();
  const id = text(form, "id");
  const name = text(form, "name");
  if (!/^[a-z][a-z0-9_]{1,30}$/.test(id) || name.length < 1 || name.length > 40) {
    return { error: "O código usa letras minúsculas, números e _ (2 a 31), e o nome tem até 40 letras." };
  }
  const { error } = await supabase.rpc("admin_save_plan", {
    p_id: id,
    p_name: name,
    p_active: form.get("active") === "on",
    p_sort: Math.max(0, Math.min(1000, Math.floor(Number(text(form, "sort"))) || 0)),
  });
  if (error) return fail(error.message);
  revalidatePath("/admin/planos");
  return {};
}
