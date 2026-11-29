import { parseBRL } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  error?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Linha repetida: a mesma operação já tinha sido gravada. */
const DUPLICATE = "23505";

export const MESSAGES: Record<string, string> = {
  invalid_amount: "Informe um valor maior que zero.",
  invalid_date: "Use uma data de hoje ou anterior.",
  invalid_split: "Para dividir, informe o nome e uma parte menor ou igual ao valor.",
  category_required: "Escolha uma categoria.",
  same_account: "Escolha duas contas diferentes.",
  account_not_found: "Essa conta não foi encontrada.",
  invalid_account: "Escolha uma conta que não seja cartão.",
  no_partner: "Ainda não há com quem compartilhar.",
  invalid_couple_expense: "Despesa dividida com alguém não entra no acerto do casal.",
  receivable_already_settled: "A parte dividida já foi recebida. Desfaça primeiro o recebimento.",
  card_required: "Parcelamento é só no cartão de crédito.",
  invalid_installments: "Use de 2 a 24 parcelas, com pelo menos um centavo cada.",
  not_editable: "Este lançamento não pode ser editado assim. Desfaça e lance de novo.",
  protected_category: "A categoria Outros não pode ser alterada.",
  savings_required: "O aporte precisa ir para uma conta do tipo Poupança.",
  goal_not_found: "Essa meta não foi encontrada.",
  invalid_main_card: "Escolha um cartão principal ativo.",
  account_not_empty: "Só dá para arquivar uma conta com saldo zero.",
  has_additional_cards: "Arquive antes os cartões adicionais deste cartão.",
  refund_of_shared: "Gasto dividido ou do casal não tem estorno. Desfaça a divisão antes.",
  refund_too_large: "O estorno não pode passar do valor da compra.",
  has_refunds: "Esta compra tem estorno. Desfaça o estorno primeiro.",
  invalid_anticipation: "Não há essa quantidade de parcelas por vir.",
  invalid_discount: "O desconto precisa ser menor que o valor antecipado.",
  withdraw_too_large: "Não há tanto guardado nesta meta.",
  invalid_payer: "Quem paga precisa ser um adulto do espaço.",
  goal_has_others: "Outra pessoa já guardou nesta meta: ela não pode voltar a ser só sua.",
};
export const GENERIC = "Não consegui salvar. Tente de novo.";
export const INVALID: ActionResult = { error: "Confira os campos e tente de novo." };
export const BAD_AMOUNT: ActionResult = { error: "Escreva o valor assim: 1.400,00" };

/** Quem pode ler e gravar é decidido no banco; aqui só garantimos que há sessão. */
export async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/dinheiro");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

export function finish(error: { code?: string; message: string } | null): ActionResult {
  if (error && error.code !== DUPLICATE) return { error: MESSAGES[error.message] ?? GENERIC };
  revalidatePath("/dinheiro", "layout");
  return {};
}

export const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export const isUuid = (value: string) => UUID.test(value);

export const uuid = (form: FormData, name: string) => {
  const value = text(form, name);
  return UUID.test(value) ? value : null;
};

/** Valor opcional: vazio vira null; texto que não é valor vira undefined. */
export function optionalCents(form: FormData, name: string): number | null | undefined {
  const typed = text(form, name);
  if (!typed) return null;
  const cents = parseBRL(typed);
  return cents === null || cents < 0 ? undefined : cents;
}

/** Dia do mês opcional, dentro de um limite. */
export function optionalDay(form: FormData, name: string, max: number): number | null | undefined {
  const typed = text(form, name);
  if (!typed) return null;
  const day = Number(typed);
  return Number.isInteger(day) && day >= 1 && day <= max ? day : undefined;
}
