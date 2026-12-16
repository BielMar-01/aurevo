"use client";

import { Heading } from "@/components/ui";
import { AgendaStrip } from "./agenda-strip";
import {
  defaultSpace,
  inArea,
  itemsOfList,
  listTotals,
  LISTS,
  sortHabits,
  showFirstSteps,
  splitTasks,
  todayInSaoPaulo,
  TIMER_KINDS,
  visibleTasks,
  type ListItem,
  type ListKey,
  type TodayCard,
  type TodaySection,
} from "@aurevo/core";
import { ChevronRight, SlidersHorizontal } from "lucide-react";
import { AreaChips } from "@/components/area-chips";
import { ShareButton } from "@/components/share-button";
import { NoDataState } from "@/components/page-header";
import { useArea } from "@/lib/use-area";
import { useTodayOrder } from "@/lib/today-order";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { CoupleDayCard } from "./couple-day-card";
import { DevotionalCard } from "./devotional-card";
import { ReviewPrompt } from "./review-prompt";
import { MoneyPanel } from "./money-panel";
import { NotifyPrompt } from "./notify-prompt";
import { SyncBanner } from "./sync-banner";
import { TodaySummary } from "./today-summary";
import { sharedSpacesIn } from "./spaces";
import { habitsForToday, TodayHabits } from "./today-habits";
import { tasksForToday, TodayTasks } from "./today-tasks";
import { HojeHeader } from "./hoje-header";
import { FirstSteps, WelcomeModal } from "./welcome";

/**
 * Os blocos na ordem escolhida. Tarefas e hábitos, quando vizinhos, ficam lado a lado nas telas largas.
 * Um bloco escondido (false) não ocupa lugar.
 */
function sectionsInOrder(order: TodaySection[], nodes: Record<TodaySection, React.ReactNode>) {
  const out: React.ReactNode[] = [];
  for (let i = 0; i < order.length; i++) {
    const key = order[i]!;
    const next = order[i + 1];
    const pair = (key === "tasks" && next === "habits") || (key === "habits" && next === "tasks");
    if (pair) {
      out.push(
        <div key={key} className="mb-4 grid items-start gap-4 empty:hidden lg:grid-cols-[3fr_2fr]">
          {nodes[key]}
          {nodes[next!]}
        </div>,
      );
      i++;
    } else if (nodes[key]) {
      out.push(<div key={key}>{key === "tasks" || key === "habits" ? <div className="mb-4">{nodes[key]}</div> : nodes[key]}</div>);
    }
  }
  return out;
}

function ListsLink({ items, created }: { items: ListItem[]; created: number }) {
  const summary = [
    ...(Object.keys(LISTS) as ListKey[]).map(
      (list) => `${LISTS[list]}: ${listTotals(itemsOfList(items, list)).openCount}`,
    ),
    ...(created > 0 ? [`mais ${created} ${created === 1 ? "lista" : "listas"}`] : []),
  ].join(" · ");
  return (
    // Navegação completa: sem rede, o service worker entrega a tela guardada.
    <a href="/listas" className="sticky-note mb-4 flex items-center justify-between gap-3">
      <span>
        <span className="block font-display text-2xl font-semibold">Listas</span>
        <span className="font-display text-lg">{summary}</span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0" />
    </a>
  );
}

/** Lê sempre do aparelho; a rede só atualiza o que está guardado. */
export function TodayScreen({ userId }: { userId: string }) {
  const { view, waiting, today, loading, owned, banner } = useOfflineData(userId);
  // As repetidas que só vencem depois ficam em Tarefas.
  const [area] = useArea();
  const [order] = useTodayOrder();
  const tasks = view && splitTasks(inArea(visibleTasks(view.tasks, today), area), today);
  const areaHabits = view ? inArea(view.habits, area) : [];
  // O que foi feito hoje, para o cartão de compartilhar o dia.
  const todayDone =
    view && {
      kind: "day" as const,
      tasks: inArea(view.tasks, area).filter((task) => task.doneAt && todayInSaoPaulo(new Date(task.doneAt)) === today).length,
      marks: areaHabits.filter((habit) => habit.days.includes(today)).length,
      workouts: (view.workouts?.week ?? []).filter((w) => todayInSaoPaulo(new Date(w.startedAt)) === today).length,
    };
  const shows = (card: TodayCard) => !view?.hiddenToday?.includes(card);
  // O nome do treino em andamento, de séries ou por tempo.
  const training =
    owned?.workout?.name ?? (owned?.timer ? TIMER_KINDS[owned.timer.config.kind].label : undefined);
  // O que falta hoje: tarefas do dia e hábitos ainda sem marcação.
  const pending =
    view && tasks
      ? (shows("tasks") ? tasksForToday(tasks.now, today).filter((task) => !task.doneAt).length : 0) +
        (shows("habits")
          ? habitsForToday(areaHabits, today).filter((habit) => !habit.days.includes(today)).length
          : 0)
      : null;

  // Os números dos cartões do topo.
  const dueToday = view && tasks ? tasksForToday(tasks.now, today) : [];
  const habitsToday = habitsForToday(areaHabits, today);
  const summaryTasks =
    view && tasks && shows("tasks")
      ? { done: dueToday.filter((task) => task.doneAt).length, total: dueToday.length }
      : undefined;
  const summaryHabits =
    view && shows("habits")
      ? { done: habitsToday.filter((habit) => habit.days.includes(today)).length, total: habitsToday.length }
      : undefined;

  return (
    <>
      {/* A data só aparece no aparelho: a tela guardada pode ser de outro dia. */}
      <HojeHeader shown={Boolean(owned)} name={view?.firstName} pending={pending} />
      <SyncBanner {...banner} />
      {/* Só para quem acabou de chegar. Dados guardados antes da recepção não trazem o aviso. */}
      {view?.welcomed === false && <WelcomeModal name={view.firstName} />}
      {view && showFirstSteps(view) && <FirstSteps data={view} />}
      {view && <ReviewPrompt today={today} />}
      {todayDone && todayDone.tasks + todayDone.marks + todayDone.workouts > 0 && (
        <div className="mb-3">
          <ShareButton label="Compartilhar meu dia" card={todayDone} />
        </div>
      )}
      {view && <AreaChips />}
      {view && <TodaySummary userId={userId} showMoney={shows("money")} tasks={summaryTasks} habits={summaryHabits} />}
      {view && <AgendaStrip data={view} today={today} />}
      <NotifyPrompt used={Boolean(view && (view.tasks.length > 0 || view.habits.length > 0))} />
      {/* Um treino começado aparece sempre, mesmo com o atalho escondido. */}
      {training && (
        <a href="/treinos/treinar" className="sticky-note mb-4 flex items-center justify-between gap-3">
          <span>
            <span className="block font-display text-2xl font-semibold">Treino em andamento</span>
            <span className="font-display text-lg break-words">
              {training}. Toque para continuar.
            </span>
          </span>
          <ChevronRight aria-hidden className="size-6 shrink-0" />
        </a>
      )}
      {view?.devotional && <DevotionalCard today={today} days={view.devotionalDays ?? []} />}
      {view?.couple && view.coupleDay && (
        <CoupleDayCard
          today={today}
          spaceId={view.coupleDay.spaceId}
          mine={view.coupleDay.mine}
          partner={view.coupleDay.partner}
          answers={view.coupleDay.answers}
          partnerName={view.couple.partnerName}
        />
      )}
      {view?.awaitingMissions ? (
        // Navegação completa: aprovar precisa de internet.
        <a href="/espacos/familia/kids" className="card mb-4 flex items-center justify-between gap-3">
          <span>
            <span className="block font-display text-2xl font-semibold">Modo Kids</span>
            <span className="text-ink-muted">
              {view.awaitingMissions === 1
                ? "1 missão aguardando a sua aprovação"
                : `${view.awaitingMissions} missões aguardando a sua aprovação`}
            </span>
          </span>
          <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
        </a>
      ) : null}
      {view && tasks ? (
        <>
          {sectionsInOrder(order, {
            tasks: shows("tasks") && (
              <TodayTasks
                tasks={tasks.now}
                today={today}
                waiting={waiting}
                spaces={sharedSpacesIn(view)}
                people={{ couple: view.couple?.people, family: view.family?.people }}
                userId={userId}
                initial={defaultSpace(view)}
              />
            ),
            habits: shows("habits") && (
              <TodayHabits
                habits={sortHabits(areaHabits)}
                today={today}
                waiting={waiting}
                spaces={sharedSpacesIn(view)}
                initial={defaultSpace(view)}
              />
            ),
            money: (shows("money") || shows("bills")) && (
              <MoneyPanel userId={userId} showMoney={shows("money")} showBills={shows("bills")} free={false} />
            ),
            lists: shows("lists") && <ListsLink items={view.listItems ?? []} created={view.lists?.length ?? 0} />,
            workouts: shows("workouts") && !training && (
              // Navegação completa: sem rede, o service worker entrega a tela guardada.
              <a href="/treinos/treinar" className="card mb-4 flex items-center justify-between gap-3">
                <span>
                  <span className="block font-display text-2xl font-semibold">Treinos</span>
                  <span className="text-ink-muted">Treinar uma ficha ou fazer um treino livre.</span>
                </span>
                <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
              </a>
            ),
            focus: (
              <a href="/foco" className="card mb-4 flex items-center justify-between gap-3">
                <span>
                  <span className="block font-display text-2xl font-semibold">Foco</span>
                  <span className="text-ink-muted">Um cronômetro para uma coisa de cada vez.</span>
                </span>
                <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
              </a>
            ),
            week: shows("week") && (
              // Navegação completa: sem rede, o service worker entrega a tela guardada.
              <a href="/resumo" className="card mb-4 flex items-center justify-between gap-3">
                <span>
                  <span className="block font-display text-2xl font-semibold">Resumo da semana</span>
                  <span className="text-ink-muted">O que foi feito, as metas e o que vem pela frente.</span>
                </span>
                <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
              </a>
            ),
          })}
          <section aria-labelledby="pausa" className="card mb-4">
            <Heading level={2} id="pausa">
              Momento de pausa
            </Heading>
            <p className="text-ink-muted">Respire, escreva ou leia algo que acalme.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
              {view.devotional && (
                <a href="/devocional" className="button-ghost">
                  Devocional
                </a>
              )}
              <a href="/diario" className="button-ghost">
                Escrever no diário
              </a>
            </div>
          </section>
          <a
            href="/configuracoes/hoje"
            className="inline-flex min-h-11 items-center gap-2 text-[0.8125rem] font-semibold text-brand"
          >
            <SlidersHorizontal aria-hidden className="size-4" />
            Escolher o que aparece em Hoje
          </a>
        </>
      ) : (
        <NoDataState loading={loading} />
      )}
    </>
  );
}
