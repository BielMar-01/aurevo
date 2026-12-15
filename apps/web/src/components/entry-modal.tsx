"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  closeEntry,
  getEntry,
  MONEY_CHANGED,
  watchEntry,
  type EntryRequest,
  type EntryType,
} from "@/lib/entry-modal";
import type { EntryOptions } from "@/lib/money-summary";
import { Modal } from "./modal";

const TITLES: Record<EntryType, string> = {
  expense: "Novo gasto",
  income: "Nova receita",
  transfer: "Nova transferência",
};

type State = EntryOptions | "loading" | "offline" | "unavailable";

/** Busca as contas a cada abertura: elas podem ter mudado desde a última. */
function EntryContent({ type, account }: EntryRequest) {
  const [state, setState] = useState<State>("loading");
  const router = useRouter();

  useEffect(() => {
    let wanted = true;
    fetch("/api/money/entry", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const options = (await response.json()) as EntryOptions;
        if (wanted) setState(options);
      })
      .catch(() => wanted && setState(navigator.onLine ? "unavailable" : "offline"));
    return () => {
      wanted = false;
    };
  }, []);

  if (state === "loading") return <p className="text-ink-muted">Carregando…</p>;
  if (state === "offline") {
    return <p role="alert">Registrar no Dinheiro precisa de internet. Tente de novo quando ela voltar.</p>;
  }
  if (state === "unavailable") {
    return <p role="alert">Não consegui abrir o seu dinheiro. Entre na sua conta e tente de novo.</p>;
  }
  if (state.accounts.length === 0) {
    return (
      <p>
        Antes de lançar, cadastre uma conta em{" "}
        <Link href="/dinheiro" onClick={closeEntry} className="font-semibold text-brand underline">
          Dinheiro
        </Link>
        .
      </p>
    );
  }
  return (
    <EntryForm
      initialType={type}
      initialAccount={account}
      accounts={state.accounts}
      categories={state.categories}
      hints={state.hints}
      userId={state.userId}
      today={state.today}
      partnerName={state.partnerName ?? undefined}
      onSaved={() => {
        window.dispatchEvent(new Event(MONEY_CHANGED));
        router.refresh();
      }}
    />
  );
}

/** O modal de lançamento, disponível em qualquer tela. */
/** O formulário de lançamento só carrega quando o modal abre (Dinheiro exige internet). */
const EntryForm = dynamic(() => import("@/app/(app)/lancar/entry-form").then((module) => module.EntryForm));

export function EntryModal() {
  const request = useSyncExternalStore(watchEntry, getEntry, () => null);
  if (!request) return null;
  return (
    <Modal title={TITLES[request.type]} onClose={closeEntry}>
      <EntryContent {...request} />
    </Modal>
  );
}
