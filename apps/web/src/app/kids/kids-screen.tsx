"use client";

import { applyKidsOperations, missionPeriod, missionsToday, todayInSaoPaulo } from "@aurevo/core";
import { Star } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { getKidsState, KIDS_SERVER_STATE, subscribeKids } from "@/lib/offline/kids-store";
import { saveOfflineShell } from "@/lib/offline/service-worker";
import { DisconnectDevice, ExitKids } from "./exit-form";
import { MissionButton } from "./mission-button";

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <div className="card">{children}</div>
    </main>
  );
}

export function KidsScreen() {
  const { saved, status, rejected } = useSyncExternalStore(subscribeKids, getKidsState, () => KIDS_SERVER_STATE);

  const loaded = status === "idle";
  useEffect(() => {
    // Só depois de carregar com sucesso, para a tela guardada ser a certa.
    if (loaded) void saveOfflineShell().catch(() => {});
  }, [loaded]);

  if (status === "revoked") {
    return (
      <Notice>
        <p className="text-lg font-semibold">Este aparelho foi desconectado.</p>
        <p className="mt-1 text-ink-muted">Para voltar a usar, um adulto precisa gerar um novo código.</p>
        {/* Navegação completa: o aparelho acabou de deixar o modo criança. */}
        <a href="/kids/parear" className="button-primary mt-3 min-h-14">
          Tenho um código
        </a>
      </Notice>
    );
  }
  if (status === "unavailable") {
    return (
      <main className="mx-auto max-w-xl px-4 py-8">
        <p className="card">Este perfil não está mais disponível. Chame um adulto.</p>
        <ExitKids />
      </main>
    );
  }
  if (!saved) {
    return (
      <Notice>
        <p role="status">
          {status === "loading" ? "Carregando…" : "Preciso de internet para carregar a primeira vez."}
        </p>
      </Notice>
    );
  }

  const { snapshot, queue, mode } = saved;
  // O dia é o do aparelho: sem internet, a tela guardada pode ser de ontem.
  const today = todayInSaoPaulo();
  const checks = applyKidsOperations(snapshot.checks, snapshot.missions, queue);
  const missions = missionsToday(snapshot.missions, checks, today);
  const waiting = new Set(
    queue.map((op) => {
      const mission = snapshot.missions.find((m) => m.id === op.missionId);
      return mission ? `${op.missionId}/${missionPeriod(mission.recurrence, op.day)}` : "";
    }),
  );

  return (
    <main className="mx-auto max-w-xl px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[32px] leading-[38px] font-semibold break-words">
          {snapshot.childName}
        </h1>
        <p className="inline-flex min-h-14 shrink-0 items-center gap-2 rounded-full bg-aura px-5 font-display text-2xl font-semibold text-on-aura">
          <Star aria-hidden className="size-6" />
          {snapshot.balance}
          <span className="sr-only">pontos</span>
        </p>
      </div>

      {(status === "offline" || status === "error") && (
        <p role="status" className="mt-3 rounded-md bg-warning-soft p-3 text-warning">
          {status === "offline" ? "Sem internet." : "Não consegui falar com a Aurevo."} Pode marcar: eu
          guardo e envio depois.
        </p>
      )}
      {rejected > 0 && (
        <p role="status" className="mt-3 rounded-md bg-info-soft p-3 text-info">
          Uma marcação não valeu mais. Confira a lista ou chame um adulto.
        </p>
      )}

      <section className="mt-4">
        <h2 className="font-display text-2xl font-semibold">Missões de hoje</h2>
        {missions.length === 0 ? (
          <p className="card mt-3">Nenhuma missão por aqui hoje.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {missions.map((m) => (
              <MissionButton
                key={m.id}
                {...m}
                queued={waiting.has(`${m.id}/${missionPeriod(m.recurrence, today)}`) && status !== "loading"}
              />
            ))}
          </ul>
        )}
        <p className="mt-2 text-ink-muted">
          Pontos de hoje: {snapshot.today === today ? snapshot.earnedToday : 0} de {snapshot.dailyCap}.
        </p>
      </section>

      {snapshot.rewards.length > 0 && (
        <section className="card mt-6">
          <h2 className="font-display text-2xl font-semibold">Recompensas</h2>
          <ul className="mt-2 divide-y divide-line">
            {snapshot.rewards.map((r) => (
              <li key={r.id} className="flex min-h-14 items-center justify-between gap-3 py-2">
                <span className="min-w-0 text-lg font-semibold break-words">{r.title}</span>
                <span className="shrink-0 rounded-full bg-surface-300 px-4 py-2 font-semibold">
                  {snapshot.balance >= r.cost ? "Dá para trocar!" : `Faltam ${r.cost - snapshot.balance}`}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-ink-muted">Para trocar, peça a um adulto.</p>
        </section>
      )}
      {mode === "device" ? <DisconnectDevice /> : <ExitKids />}
    </main>
  );
}
