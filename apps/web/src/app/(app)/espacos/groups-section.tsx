import { Heading } from "@/components/ui";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import type { GroupListItem } from "@/lib/server/groups";
import { createGroup } from "./grupos/actions";
import { EnterCodeForm } from "./invite-parts";

export function GroupsSection({ groups }: { groups: GroupListItem[] }) {
  return (
    <section aria-labelledby="grupos" className="card flex flex-col gap-3">
      <div>
        <Heading level={2} id="grupos">
          Grupos
        </Heading>
        <p className="mt-1 text-ink-muted">
          Amigos, turma de treino, clube de leitura: até 20 pessoas acompanham os avanços uns dos
          outros. Cada um escolhe o que mostra; carga, repetições e fichas nunca saem de você.
        </p>
      </div>
      {groups.length > 0 && (
        <ul aria-label="Seus grupos" className="divide-y divide-line">
          {groups.map((group) => (
            <li key={group.id}>
              <Link
                href={`/espacos/grupos/${group.id}`}
                className="flex min-h-14 items-center justify-between gap-3 py-2"
              >
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{group.name}</span>
                  <span className="text-[0.8125rem] text-ink-muted">
                    {group.people} {group.people === 1 ? "pessoa" : "pessoas"}
                    {group.isOwner && " · você criou"}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ActionForm action={createGroup} submitLabel="Criar grupo" successMessage={null} className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 font-semibold">
          Nome do novo grupo
          <input className="field font-normal" name="name" maxLength={40} placeholder="Ex.: Turma da corrida" required />
        </label>
      </ActionForm>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
          Recebi um convite
        </summary>
        <EnterCodeForm />
      </details>
    </section>
  );
}
