"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { openEntry } from "@/lib/entry-modal";

export function OpenEntry() {
  const router = useRouter();
  useEffect(() => {
    openEntry();
    router.replace("/dinheiro");
  }, [router]);
  return null;
}
