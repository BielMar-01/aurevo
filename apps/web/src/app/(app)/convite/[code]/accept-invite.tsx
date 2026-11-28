"use client";

import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { acceptInvite } from "../../espacos/actions";

export function AcceptInvite({ code, label }: { code: string; label: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton
        action={async () => {
          const result = await acceptInvite(code);
          if (!result.error) {
            // Recarga completa de propósito: as telas passam a incluir o Casal.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign("/espacos");
          }
          return result;
        }}
      >
        {label}
      </ActionButton>
      <Link href="/hoje" className="button-ghost">
        Agora não
      </Link>
    </div>
  );
}
