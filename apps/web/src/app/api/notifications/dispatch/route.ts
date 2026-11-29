import { createClient } from "@supabase/supabase-js";
import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { json } from "@/lib/server/api";
import { sendPush, vapidKeys, type Target } from "@/lib/server/push";
import { supabaseEnv } from "@/lib/supabase/env";

export const maxDuration = 60;

interface Claimed {
  id: string;
  kind: string;
  title: string;
  body: string;
  url: string;
  subscriptions: Target[] | null;
}

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Chamada pelo agendador do Supabase. Sem sessão de ninguém: só com o segredo de envio. */
export async function POST(request: NextRequest) {
  const secret = process.env.NOTIFICATIONS_DISPATCH_SECRET;
  const keys = vapidKeys();
  const env = supabaseEnv();
  if (!secret || !keys || !env) {
    // Ajuda a configurar: diz só quais nomes faltam (os de .env.example), nunca um valor.
    const missing = Object.entries({
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
      NOTIFICATIONS_DISPATCH_SECRET: secret,
    }).flatMap(([name, value]) => (value ? [] : [name]));
    return json({ error: "not_configured", missing }, 503);
  }
  // Conferido aqui antes de tocar no banco, em tempo constante.
  if (!timingSafeEqual(digest(request.headers.get("x-aurevo-dispatch") ?? ""), digest(secret))) {
    return json({ error: "forbidden" }, 403);
  }

  const supabase = createClient(env.url, env.key, { auth: { persistSession: false } });
  const claimed = await supabase.rpc("claim_notifications", { p_secret: secret, p_limit: 100 });
  if (claimed.error) return json({ error: "temporary" }, 503);

  const sent: string[] = [];
  const gone = new Set<string>();
  const queue = claimed.data as Claimed[];
  // Poucos por vez: o tempo da função é limitado, e o que sobrar volta na próxima chamada.
  for (let start = 0; start < queue.length; start += 10) {
    await Promise.all(
      queue.slice(start, start + 10).map(async (item) => {
        const results = await Promise.all(
          (item.subscriptions ?? []).map(async (target) => {
            const result = await sendPush(keys, target, {
              title: item.title,
              body: item.body,
              url: item.url,
              tag: item.id,
            });
            if (result === "gone") gone.add(target.endpoint);
            return result;
          }),
        );
        // Falha passageira em todos os aparelhos: tenta de novo depois.
        if (!results.includes("failed") || results.includes("sent")) sent.push(item.id);
      }),
    );
  }

  const finished = await supabase.rpc("finish_notifications", {
    p_secret: secret,
    p_sent: sent,
    p_gone: [...gone],
  });
  if (finished.error) return json({ error: "temporary" }, 503);
  // Só contagens: nada do conteúdo fica nos registros de quem chamou.
  return json({ claimed: queue.length, sent: sent.length, gone: gone.size });
}
