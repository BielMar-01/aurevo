import Link from "next/link";
import type { LocalState } from "@/lib/offline/db";
import { dismissRejected, sync, type SyncStatus } from "@/lib/offline/store";
import { formatSavedAt } from "./format";

interface Props {
  status: SyncStatus;
  local: LocalState | null;
  delivered: number;
  catchingUp: boolean;
}

const actions = (n: number) => `${n} ${n === 1 ? "ação" : "ações"}`;

function message({ status, local, delivered, catchingUp }: Props): string | null {
  const pending = local?.queue.length ?? 0;
  const waiting = pending > 0 ? ` ${actions(pending)} aguardando envio.` : "";
  const updated = local?.savedAt ? ` Atualizado em ${formatSavedAt(local.savedAt)}.` : "";

  switch (status) {
    case "unreachable":
      return `Sem conexão. Você pode continuar e a Aurevo envia depois.${waiting}${updated}`;
    case "error":
      return `Não consegui sincronizar agora.${waiting}${updated}`;
    case "auth":
      return `Sua sessão venceu. Entre de novo para sincronizar.${waiting}`;
    case "storage":
      return "Este navegador não deixou guardar dados no aparelho. Nada novo será salvo.";
    case "syncing":
      return catchingUp && pending > 0 ? "Sincronizando…" : null;
    case "idle":
      if (delivered === 0) return null;
      return delivered === 1 ? "1 ação enviada." : `${delivered} ações enviadas.`;
  }
}

export function SyncBanner(props: Props) {
  const text = message(props);
  const rejected = props.local?.rejected ?? [];

  return (
    // A região fica sempre na página para o leitor de tela anunciar as mudanças.
    <div role="status" className="empty:hidden">
      {text && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-info-soft p-4 text-info">
          <p>{text}</p>
          {props.status === "auth" && (
            <Link href="/entrar" className="button-ghost">
              Entrar
            </Link>
          )}
          {props.status === "error" && (
            <button type="button" onClick={() => void sync()} className="button-ghost">
              Tentar de novo
            </button>
          )}
        </div>
      )}
      {rejected.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-warning-soft p-4 text-warning">
          <p className="break-words">Não consegui salvar: {rejected.join(", ")}.</p>
          <button type="button" onClick={() => void dismissRejected()} className="button-ghost">
            Entendi
          </button>
        </div>
      )}
    </div>
  );
}
