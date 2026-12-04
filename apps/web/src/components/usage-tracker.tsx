"use client";

import { featureOfPath } from "@aurevo/core";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Uma abertura por função e por dia, em cada aparelho. Sem rede ou sem sessão, simplesmente não conta. */
export function UsageTracker() {
  const pathname = usePathname();
  useEffect(() => {
    const feature = featureOfPath(pathname);
    if (!feature || !navigator.onLine) return;
    const key = `aurevo-uso-${new Date().toISOString().slice(0, 10)}-${feature}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      return;
    }
    void fetch("/api/uso", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);
  return null;
}
