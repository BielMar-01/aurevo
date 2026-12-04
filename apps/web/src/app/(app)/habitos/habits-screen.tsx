"use client";

import { defaultSpace, inArea, sortHabits, type Habit, type Tracker } from "@aurevo/core";
import { useSyncExternalStore } from "react";
import { AreaChips } from "@/components/area-chips";
import { useArea } from "@/lib/use-area";
import { EmptyState, PageHeader } from "@/components/page-header";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { NewItemButton } from "../hoje/new-item-button";
import { sharedSpacesIn } from "../hoje/spaces";
import { SyncBanner } from "../hoje/sync-banner";
import { ClosedGoals, isClosed } from "./closed-goals";
import { GoalDetail } from "./goal-detail";
import { HabitList } from "./habit-list";
import { TrackerCard } from "./tracker-card";
import { YearReview } from "./year-review";

/** /habitos#meta-<id> abre a visão do ano. No endereço, o "voltar" do aparelho funciona. */
const subscribeHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const openGoal = () =>
  window.location.hash.startsWith("#meta-") ? window.location.hash.slice(6) : "";

const hasTracker = (habit: Habit): habit is Habit & { tracker: Tracker } => Boolean(habit.tracker);

/** O rastreador: metas com quantidade em cima, hábitos de marcar o dia embaixo. */
export function HabitsScreen({ userId }: { userId: string }) {
  const { view, waiting, today, loading, banner } = useOfflineData(userId);
  const [area] = useArea();
  const habits = view ? sortHabits(inArea(view.habits, area)) : [];
  const goals = habits.filter(hasTracker);
  const trackers = goals.filter((goal) => !isClosed(goal, today));
  const closed = goals.filter((goal) => isClosed(goal, today));
  const opened = useSyncExternalStore(subscribeHash, openGoal, () => "");
  const detail = goals.find((goal) => goal.id === opened);
  const routine = habits.filter((habit) => !habit.tracker);
  const spaces = view ? sharedSpacesIn(view) : [];

  return (
    <>
      <PageHeader title="Hábitos" />
      <SyncBanner {...banner} />
      {view && detail ? (
        <div className="mx-auto max-w-2xl">
          <GoalDetail key={detail.id} goal={detail} today={today} />
        </div>
      ) : view ? (
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <AreaChips />
          <NewItemButton kind="habit" spaces={spaces} initial={defaultSpace(view)} />
          {habits.length === 0 && (
            <p className="card text-ink-muted">
              {area === "all" ? "Nenhum hábito ainda. Comece com um bem pequeno." : "Nenhum hábito nesta área."}
            </p>
          )}
          {trackers.length > 0 && (
            <section aria-label="Metas" className="flex flex-col gap-4">
              <h2 className="font-display text-2xl font-semibold">Metas</h2>
              {trackers.map((habit) => (
                <TrackerCard
                  key={habit.id}
                  habit={habit}
                  today={today}
                  waiting={waiting.has(habit.id)}
                  spaces={spaces}
                />
              ))}
            </section>
          )}
          {routine.length > 0 && (
            <HabitList habits={routine} today={today} waiting={waiting} spaces={spaces} />
          )}
          {closed.length > 0 && <ClosedGoals goals={closed} all={goals} today={today} />}
          <YearReview habits={habits} today={today} />
        </div>
      ) : (
        <EmptyState>
          {loading
            ? "Carregando…"
            : "Ainda não há dados neste aparelho. Conecte-se uma vez para carregar."}
        </EmptyState>
      )}
    </>
  );
}
