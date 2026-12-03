import type { CookieOptions } from "@supabase/ssr";

/**
 * Os cookies da sessão só são lidos pelo servidor: o navegador nunca fala com o Supabase direto.
 * Por isso nenhum script da página precisa vê-los (HttpOnly), e só viajam por HTTPS (Secure).
 * Uma falha de XSS, se um dia existir, não leva a sessão embora.
 */
export function sessionCookie(options: CookieOptions | undefined, secure: boolean): CookieOptions {
  return { ...options, httpOnly: true, secure, sameSite: "lax", path: "/" };
}
