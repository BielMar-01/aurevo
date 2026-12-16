import { Heading } from "@/components/ui";
import {
  COUPLE_PART_LABEL,
  answerOn,
  coupleDayOf,
  coupleHistory,
  groupCoupleAnswers,
  coupleStreak,
  todayInSaoPaulo,
  addDaysTo,
  type CouplePart,
} from "@aurevo/core";
import { ArrowLeft, Check, Heart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { shortDay } from "@/lib/format-day";
import { loadSharedSpaces } from "@/lib/server/couple";
import { AnswerForm } from "./answer-form";
import { createClient } from "@/lib/supabase/server";
import { SpaceTabs } from "../space-tabs";

export const metadata: Metadata = { title: "Dias do casal" };

/** Quantos dias a tela lê; as marcações mais antigas continuam guardadas. */
const SHOWN_DAYS = 365;

const PARTS: CouplePart[] = ["phrase", "question", "task"];

/** As respostas escritas de um dia: a sua e, se você já escreveu a sua, a do outro (RN-213). */
function Answers({
  spaceId,
  day,
  entry,
  partner,
  editable,
}: {
  spaceId: string;
  day: string;
  entry: { mine: string | null; partner: string | null } | null;
  partner: string;
  editable: boolean;
}) {
  return (
    <div className="mt-2 flex flex-col gap-1">
      {entry?.mine && (
        <p className="break-words whitespace-pre-wrap">
          <span className="font-semibold">Você:</span> {entry.mine}
        </p>
      )}
      {entry?.partner && (
        <p className="break-words whitespace-pre-wrap">
          <span className="font-semibold">{partner}:</span> {entry.partner}
        </p>
      )}
      {!entry?.mine && (
        <p className="text-[0.8125rem] text-ink-muted">Você não escreveu uma resposta neste dia.</p>
      )}
      {editable && <AnswerForm space={spaceId} day={day} current={entry?.mine ?? null} />}
    </div>
  );
}

/** O histórico do Dia do casal (RN-197): dias anteriores, o que era cada parte e quem marcou. Só online. */
export default async function CoupleHistoryPage() {
  await connection();
  const supabase = await createClient();
  if (!supabase) {
    return (
      <>
        <SpaceTabs current="/espacos/casal" />
        <PageHeader title="Dias do casal" subtitle="Perguntas e momentos a dois." />
        <EmptyState>Entre com uma conta para ver o histórico.</EmptyState>
      </>
    );
  }
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const userId = data.claims.sub;
  const { couple } = await loadSharedSpaces(supabase, userId);

  const rows = couple
    ? await supabase
        .from("couple_day_marks")
        .select("user_id, day, part")
        .eq("space_id", couple.spaceId)
        .gte("day", addDaysTo(todayInSaoPaulo(), -SHOWN_DAYS))
    : null;
  // O banco só entrega a resposta do outro a quem já escreveu a sua naquele dia (RN-213).
  const written = couple
    ? await supabase
        .from("couple_day_answers")
        .select("user_id, day, answer")
        .eq("space_id", couple.spaceId)
        .gte("day", addDaysTo(todayInSaoPaulo(), -SHOWN_DAYS))
    : null;
  if (rows?.error || written?.error) throw new Error("couple_day_unavailable");
  const answers = groupCoupleAnswers(
    (written?.data ?? []).map((row) => ({ user_id: row.user_id, day: String(row.day), answer: row.answer })),
    userId,
  );
  const today = todayInSaoPaulo();
  const recentFrom = addDaysTo(today, -7);

  const fromMarks = couple
    ? coupleHistory(
        couple.spaceId,
        (rows?.data ?? []).map((row) => ({ userId: row.user_id, day: String(row.day), part: row.part as CouplePart })),
      )
    : [];
  // Um dia em que só houve resposta, sem marcação, também fica no histórico.
  const marked = new Set(fromMarks.map((entry) => entry.day));
  const history = [
    ...fromMarks,
    ...answers
      .filter((entry) => !marked.has(entry.day))
      .map((entry) => ({ day: entry.day, content: coupleDayOf(couple!.spaceId, entry.day), marks: [] })),
  ].sort((a, b) => b.day.localeCompare(a.day));
  // Quem está no casal agora: só essas pessoas fecham o dia (RN-206).
  const members = couple ? [userId, ...(couple.partner ? [couple.partner.userId] : [])] : [];
  const streak = coupleStreak(
    (rows?.data ?? []).map((row) => ({ userId: row.user_id, day: String(row.day), part: row.part as CouplePart })),
    members,
    todayInSaoPaulo(),
  );
  const nameOf = (id: string) => (id === userId ? "Você" : (couple?.partner?.userId === id ? couple.partner.name : "Ex-membro"));

  return (
    <>
      <SpaceTabs current="/espacos/casal" />
      <PageHeader title="Dias do casal" subtitle="Perguntas e momentos a dois." />
      <Link href="/espacos" className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
        <ArrowLeft aria-hidden className="size-5" />
        Voltar para Espaços
      </Link>
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        {!couple ? (
          <EmptyState>O histórico aparece quando você tiver um Casal.</EmptyState>
        ) : history.length === 0 ? (
          <EmptyState>Nada marcado ainda. Quando vocês marcarem o Dia do casal em Hoje, ele fica guardado aqui.</EmptyState>
        ) : (
          <>
            <section aria-label="Ofensiva do casal" className="card">
              <Heading level={2}>
                {streak.current === 0
                  ? "Sem ofensiva agora"
                  : `${streak.current} ${streak.current === 1 ? "dia seguido" : "dias seguidos"}`}
              </Heading>
              <p className="text-[0.8125rem] text-ink-muted">
                Conta o dia em que {couple?.partner ? "os dois fizeram" : "você fez"} a frase, a pergunta e a tarefa.
                {streak.best > 0 && ` Maior sequência: ${streak.best} ${streak.best === 1 ? "dia" : "dias"}.`}
              </p>
            </section>
            <p className="text-ink-muted">
              A frase, a pergunta e a tarefa de cada dia já marcado, e quem fez cada uma. Cada um escreve a sua resposta da pergunta; a do outro só aparece depois que você escreve a sua.
            </p>
            {history.map((entry) => (
              <section key={entry.day} className="card">
                <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
                  <Heart aria-hidden className="size-6 text-space-couple" />
                  {shortDay(entry.day)}
                </h2>
                <ul className="ruled mt-2">
                  {PARTS.map((part) => {
                    const who = entry.marks.filter((mark) => mark.parts.includes(part)).map((mark) => nameOf(mark.userId));
                    return (
                      <li key={part} className="py-3">
                        <p className="text-[0.8125rem] font-semibold text-ink-muted">{COUPLE_PART_LABEL[part]}</p>
                        <p className="mt-1 break-words">{entry.content[part]}</p>
                        <p className="mt-1 flex items-center gap-1 text-[0.8125rem] text-ink-muted">
                          <Check aria-hidden className="size-4" />
                          {who.length > 0 ? `Feito por ${who.join(" e ")}` : "Ninguém marcou"}
                        </p>
                        {part === "question" && (
                          <Answers
                            spaceId={couple!.spaceId}
                            day={entry.day}
                            entry={answerOn(answers, entry.day)}
                            partner={couple?.partner?.name ?? "Outra pessoa"}
                            editable={entry.day >= recentFrom}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </>
  );
}
