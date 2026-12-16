"use client";

import { defaultSpace, filterTasks, inArea, splitTasks, TASK_STATUS, tagsInUse, visibleTasks, type TaskStatus } from "@aurevo/core";
import { useState } from "react";
import { AreaChips } from "@/components/area-chips";
import { useArea } from "@/lib/use-area";
import { Chip } from "@/components/ui/chip";
import { SearchBox } from "@/components/search-box";
import { SelectField } from "@/components/fields";
import { PageHeader, NoDataState } from "@/components/page-header";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { sharedSpacesIn } from "../hoje/spaces";
import { SyncBanner } from "../hoje/sync-banner";
import { TaskList } from "../hoje/task-list";
import { EarlierDone } from "./earlier-done";
import { TaskTabs } from "./task-tabs";

/** As coisas do dia a dia. Lê do aparelho, como as outras telas offline. */
export function TasksScreen({ userId }: { userId: string }) {
  const { view, waiting, today, loading, banner } = useOfflineData(userId);
  const [text, setText] = useState("");
  const [status, setStatus] = useState<TaskStatus>("all");
  const [tag, setTag] = useState("");
  const [area] = useArea();
  const filtering = text.trim() !== "" || status !== "all" || tag !== "" || area !== "all";
  const tasks =
    view &&
    splitTasks(filterTasks(inArea(visibleTasks(view.tasks, today), area), { text, status, tag }), today);
  const total = view ? visibleTasks(view.tasks, today).length : 0;
  const tags = view ? tagsInUse(view.tasks.map((task) => task.tags)) : [];
  // Uma etiqueta que deixou de existir não pode deixar o filtro preso numa lista vazia.
  if (tag && !tags.includes(tag)) setTag("");

  return (
    <>
      <TaskTabs current="/tarefas" />
      <PageHeader title="Tarefas" />
      <SyncBanner {...banner} />
      {view && tasks ? (
        <div className="mx-auto max-w-2xl">
          {total > 0 && <AreaChips />}
          {total > 0 && (
            <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
              <SearchBox label="Buscar nas tarefas" value={text} onChange={setText} />
              <div className="w-44">
                <SelectField
                  label="Mostrar"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as TaskStatus)}
                  options={Object.entries(TASK_STATUS).map(([value, label]) => ({ value, label }))}
                  data-no-draft
                />
              </div>
            </div>
          )}
          {tags.length > 0 && (
            <div role="group" aria-label="Filtrar por etiqueta" className="mb-3 flex flex-wrap gap-1.5">
              {tags.map((name) => (
                <Chip key={name} pressed={tag === name} onClick={() => setTag(tag === name ? "" : name)}>
                  #{name}
                </Chip>
              ))}
            </div>
          )}
          {filtering && tasks.now.length + tasks.later.length === 0 && (
            <p role="status" className="card mb-3 text-ink-muted">
              Nenhuma tarefa com esse filtro.
            </p>
          )}
          <TaskList
            tasks={tasks.now}
            later={tasks.later}
            waiting={waiting}
            spaces={sharedSpacesIn(view)}
            people={{ couple: view.couple?.people, family: view.family?.people }}
            userId={userId}
            initial={defaultSpace(view)}
          />
          {!filtering && (
            <div className="mt-3">
              <EarlierDone
                tasks={view.tasks}
                today={today}
                waiting={waiting}
                spaces={sharedSpacesIn(view)}
                people={{ couple: view.couple?.people, family: view.family?.people }}
                userId={userId}
              />
            </div>
          )}
        </div>
      ) : (
        <NoDataState loading={loading} />
      )}
    </>
  );
}
