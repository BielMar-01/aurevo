import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { sessionCookie } from "./cookies";
import { supabaseEnv } from "./env";

/** Cliente com o token do usuário (RLS ativa). Retorna null no modo demonstração. */
export async function createClient() {
  const env = supabaseEnv();
  if (!env) return null;
  const cookieStore = await cookies();

  return createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(items) {
        try {
          for (const { name, value, options } of items) cookieStore.set(name, value, sessionCookie(options, process.env.NODE_ENV === "production"));
        } catch {
          // Server Components não gravam cookies; o proxy renova a sessão.
        }
      },
    },
  });
}
