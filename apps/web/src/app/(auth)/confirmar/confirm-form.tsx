"use client";

import { useActionState } from "react";
import type { ConfirmType } from "@/lib/confirm";
import { confirmLink, type AuthState } from "../actions";

export function ConfirmForm({ type, tokenHash, button }: { type: ConfirmType; tokenHash: string; button: string }) {
  const [state, action, pending] = useActionState(confirmLink, {} as AuthState);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="token_hash" value={tokenHash} />
      {state.error && (
        <p role="alert" className="text-negative">
          {state.error}
        </p>
      )}
      <button className="button-primary" disabled={pending}>
        {pending ? "Um instante…" : button}
      </button>
    </form>
  );
}
