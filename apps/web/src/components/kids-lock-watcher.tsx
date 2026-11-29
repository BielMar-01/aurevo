"use client";

import { useEffect } from "react";

const CHANNEL = "aurevo-kids-lock";

/** Avisa as outras abas deste aparelho de que ele foi travado no modo criança. */
export function announceKidsLock() {
  if (!("BroadcastChannel" in window)) return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage("locked");
  channel.close();
}

/** Uma aba aberta antes da trava recarrega, e o servidor a leva para a tela da criança. */
export function KidsLockWatcher() {
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = () => window.location.reload();
    return () => channel.close();
  }, []);
  return null;
}
