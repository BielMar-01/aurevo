import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/page-header";
import { normalizeInviteCode } from "@/lib/invite";
import { loadCategories } from "@/lib/server/money";
import { createClient } from "@/lib/supabase/server";
import { AcceptInvite } from "./accept-invite";

// O endereço contém o código: não deve ser enviado a outros sites nem indexado.
export const metadata: Metadata = { title: "Convite", referrer: "no-referrer", robots: { index: false } };

export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const code = normalizeInviteCode((await params).code);
  const supabase = await createClient();
  if (!supabase) redirect("/espacos");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");

  // RN-022: antes de aceitar, só o tipo do espaço, quem convidou e a validade.
  const preview = code ? await supabase.rpc("preview_invite", { p_code: code }) : null;
  if (preview?.error) throw new Error("invite_unavailable");
  const invite = preview?.data?.[0] as
    | { space_kind: string; inviter_name: string; invite_role: "member" | "guardian" }
    | undefined;

  if (!code || !invite || !["couple", "family"].includes(invite.space_kind)) {
    return (
      <>
        <PageHeader title="Convite" />
        <EmptyState>
          Este convite não vale mais ou o código está errado. Peça um novo ou veja{" "}
          <Link href="/espacos" className="font-semibold text-brand underline">
            Espaços
          </Link>
          .
        </EmptyState>
      </>
    );
  }

  if (invite.space_kind === "family") {
    return (
      <>
        <PageHeader title="Convite" />
        <div className="card mx-auto flex max-w-xl flex-col gap-3">
          <h2 className="font-display text-2xl font-semibold break-words">
            {invite.inviter_name} convidou você para uma Família
          </h2>
          <p>
            Você entra como{" "}
            <strong>{invite.invite_role === "guardian" ? "Responsável" : "Membro"}</strong>.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Todos veem as tarefas e listas marcadas como “Família”, inclusive as já criadas.</li>
            <li>Os membros podem marcar e editar o que é compartilhado.</li>
            <li>Os adultos veem os perfis das crianças, as missões e os pontos.</li>
            {invite.invite_role === "guardian" && (
              <li>Como Responsável, você também cria perfis, aprova missões e convida membros.</li>
            )}
            <li>
              <strong>O resto continua só seu:</strong> contas, saldos, lançamentos, hábitos e o que
              for “Só você”.
            </li>
            <li>Ao sair, o que foi compartilhado continua no espaço.</li>
          </ul>
          <AcceptInvite code={code} label="Entrar na Família" />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Convite" />
      <div className="card mx-auto flex max-w-xl flex-col gap-3">
        <h2 className="font-display text-2xl font-semibold break-words">
          {invite.inviter_name} convidou você para um Casal
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Vocês veem as tarefas e listas marcadas como “Casal”, inclusive as já criadas.</li>
          <li>Os dois podem marcar e editar o que é compartilhado.</li>
          <li>
            Nas despesas que você marcar como do casal, a outra pessoa vê valor, data, categoria e
            descrição.
          </li>
          <li>
            <strong>O resto continua só seu:</strong> contas, saldos, outros lançamentos, hábitos e o
            que for “Só você”.
          </li>
          <li>Ao sair, o que foi compartilhado continua no espaço.</li>
        </ul>
        <AcceptInvite
          code={code}
          label="Entrar no Casal"
          categories={(await loadCategories(supabase, data.claims.sub)).expense}
        />
      </div>
    </>
  );
}
