import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { INVITE_COOKIE, inviteCodeFromPath } from "@/lib/invite";
import { KIDS_COOKIE, KIDS_DEVICE_COOKIE, KIDS_PAIR_PATH, KIDS_PATH } from "@/lib/kids-cookie";
import { sessionCookie } from "@/lib/supabase/cookies";
import { supabaseEnv } from "@/lib/supabase/env";

/** Páginas de entrada que mudam quem já tem sessão para Hoje. */
/** "Esta sessão não tem duas etapas ligadas": guarda o id da sessão, por pouco tempo. */
const MFA_CHECKED_COOKIE = "aurevo-mfa-ok";
const AUTH_PAGES = ["/entrar", "/cadastrar", "/esqueci-senha"];
/** Abertas a todos, com ou sem sessão: a apresentação e a confirmação dos links de e-mail. */
const OPEN_PAGES = ["/", "/confirmar", "/o-que-faz", "/para-quem-e", "/planos", "/perguntas", "/baixar", "/l"];
/** Abre também o que vem depois do endereço, como /o-que-faz/tarefas. */
const isOpen = (pathname: string) => OPEN_PAGES.some((page) => pathname === page || (page !== "/" && pathname.startsWith(`${page}/`)));

async function handle(request: NextRequest, pass: () => NextResponse) {
  const env = supabaseEnv();
  let response = pass();
  if (!env) return response;

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(items, headers) {
        for (const { name, value } of items) request.cookies.set(name, value);
        response = pass();
        for (const { name, value, options } of items) {
          response.cookies.set(name, value, sessionCookie(options, request.nextUrl.protocol === "https:"));
        }
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const { pathname } = request.nextUrl;
  const isAuthPage = AUTH_PAGES.includes(pathname);
  const signedIn = Boolean(data?.claims);

  // O aparelho da criança só abre a tela das missões, com ou sem alguém conectado.
  if (request.cookies.has(KIDS_DEVICE_COOKIE)) {
    if (pathname === KIDS_PATH) return response;
    const locked = NextResponse.redirect(new URL(KIDS_PATH, request.url));
    for (const cookie of response.cookies.getAll()) locked.cookies.set(cookie);
    return locked;
  }

  // Modo criança: com a sessão do responsável aberta, só a tela das missões abre (RN-080).
  if (signedIn && request.cookies.has(KIDS_COOKIE) && pathname !== KIDS_PATH) {
    const locked = NextResponse.redirect(new URL(KIDS_PATH, request.url));
    for (const cookie of response.cookies.getAll()) locked.cookies.set(cookie);
    return locked;
  }
  // Ligar o aparelho da criança não exige conta. Com alguém conectado, a tela pede para sair.
  if (pathname === KIDS_PAIR_PATH) return response;
  // Com a verificação em duas etapas ligada, quem entrou só com a senha passa antes por ela.
  // O cookie da sessão não traz os fatores, então pergunta ao servidor; o resultado "sem fatores"
  // vale por 5 minutos na mesma sessão, para não pesar em toda tela.
  if (signedIn && pathname !== "/verificar" && !isOpen(pathname) && data?.claims.aal !== "aal2") {
    const sessionId = String(data?.claims.session_id ?? "sem-sessao");
    let needsSecondFactor = false;
    if (request.cookies.get(MFA_CHECKED_COOKIE)?.value !== sessionId) {
      const { data: current } = await supabase.auth.getUser();
      needsSecondFactor = Boolean(current.user?.factors?.some((f) => f.factor_type === "totp" && f.status === "verified"));
      if (!needsSecondFactor) {
        response.cookies.set(MFA_CHECKED_COOKIE, sessionId, {
          httpOnly: true,
          sameSite: "lax",
          secure: request.nextUrl.protocol === "https:",
          maxAge: 300,
          path: "/",
        });
      }
    }
    if (needsSecondFactor) {
      const target = new URL("/verificar", request.url);
      if (pathname !== "/" && /^\/[A-Za-z0-9/_-]*$/.test(pathname)) target.searchParams.set("proximo", pathname);
      const verify = NextResponse.redirect(target);
      for (const cookie of response.cookies.getAll()) verify.cookies.set(cookie);
      return verify;
    }
  }
  if (!signedIn && isOpen(pathname)) return response;
  const invite = inviteCodeFromPath(pathname);
  if (signedIn === isAuthPage) {
    const redirect = NextResponse.redirect(new URL(signedIn ? "/hoje" : "/entrar", request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    if (invite && !signedIn) {
      redirect.cookies.set(INVITE_COOKIE, invite, {
        httpOnly: true,
        sameSite: "lax",
        secure: request.nextUrl.protocol === "https:",
        maxAge: 7 * 24 * 60 * 60,
        path: "/",
      });
    }
    return redirect;
  }
  // Chegou ao convite já com sessão: o código guardado cumpriu o papel.
  if (invite && request.cookies.has(INVITE_COOKIE)) response.cookies.delete(INVITE_COOKIE);

  return response;
}

/**
 * Política de conteúdo com número de uso único (nonce) a cada pedido: só roda script que o servidor
 * marcou, então um script injetado numa página não executa. O Next.js lê o nonce do cabeçalho da
 * política e o põe nos próprios scripts. Os estilos em linha continuam permitidos (o React os usa).
 */
function contentPolicy(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** Renova a sessão e protege as telas. O acesso aos dados é garantido pela RLS no banco. */
export async function proxy(request: NextRequest) {
  // Em desenvolvimento o React precisa de eval: a política vale só na versão publicada.
  if (process.env.NODE_ENV !== "production") return handle(request, () => NextResponse.next({ request }));
  const nonce = btoa(crypto.randomUUID());
  const policy = contentPolicy(nonce);
  // Os cabeçalhos são lidos depois de a sessão renovar os cookies, para o servidor ver os novos.
  const pass = () => {
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", policy);
    headers.set("x-nonce", nonce);
    return NextResponse.next({ request: { headers } });
  };
  const response = await handle(request, pass);
  // Redirecionamento não tem página para proteger.
  if (response.status < 300 || response.status >= 400) response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  // Ficam de fora: arquivos estáticos, ícones, manifest, service worker, a tela sem conexão,
  // o retorno do e-mail e a API (que responde 401 em vez de redirecionar).
  matcher: ["/((?!_next/|api/|auth/|offline$|sw\\.js|icons/|icon\\.svg|apple-icon|manifest\\.webmanifest|favicon\\.ico|robots\\.txt|sitemap\\.xml|og-aurevo\\.png|aurevo\\.apk|\\.well-known/|capturas/).*)"],
};
