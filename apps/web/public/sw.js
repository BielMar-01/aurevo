/* Service worker da Aurevo: abre o app sem rede. Os dados ficam no IndexedDB, não aqui. */
const PAGES = "aurevo-pages-v1"; // o mesmo nome é usado em src/lib/offline/service-worker.ts
const STATIC = "aurevo-static-v1";
// Telas que funcionam sem rede. A primeira é a de entrada. Os dados não vão no HTML.
const SHELLS = ["/hoje", "/diario", "/devocional", "/tarefas", "/listas", "/habitos", "/resumo", "/kids", "/treinos/treinar", "/treinos/guardado", "/busca", "/agenda", "/foco", "/resumo/revisao"];
// Sem rede, as outras telas de Treinos levam para a de treinar, que funciona.
const TRAIN = "/treinos/treinar";
// Fichas e Exercícios sem rede: uma tela de leitura, feita com o que está guardado no aparelho.
const SAVED = "/treinos/guardado";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Para onde levar, sem rede, quem abriu uma tela de Treinos que precisa de internet. null: a de treinar. */
function savedTarget(pathname) {
  if (pathname === "/treinos") return SAVED;
  if (pathname === "/treinos/exercicios") return SAVED + "?aba=exercicios";
  const plan = /^\/treinos\/fichas\/([^/]+)$/.exec(pathname);
  if (plan && UUID.test(plan[1])) return SAVED + "?ficha=" + plan[1];
  return null;
}
// O servidor só entrega esta no modo criança, então só existe guardada nele.
const KIDS = "/kids";
const OFFLINE = "/offline";
const MAX_STATIC = 200;

async function cacheAssets(paths) {
  const cache = await caches.open(STATIC);
  await Promise.all(
    paths.map(async (path) => {
      if (!(await cache.match(path))) await cache.add(path).catch(() => {});
    }),
  );
  // Descarta os arquivos mais antigos, que sobram de versões anteriores.
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_STATIC)).map((k) => cache.delete(k)));
}

const assetsIn = (html) => [...new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) ?? [])];

/** Guarda uma página só se ela veio inteira, sem redirecionar para o login. */
async function savePage(path) {
  const response = await fetch(path, { cache: "no-store", credentials: "same-origin" });
  if (!response.ok || response.redirected) return;
  const html = await response.clone().text();
  await cacheAssets(assetsIn(html));
  await (await caches.open(PAGES)).put(path, response);
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(savePage(OFFLINE));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n !== PAGES && n !== STATIC).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "save-shell") return;
  event.waitUntil(
    (async () => {
      await cacheAssets(event.data.assets);
      // O aviso de sem conexão é refeito caso o cache tenha sido limpo.
      await savePage(OFFLINE);
      await Promise.all(SHELLS.map(savePage));
    })().catch(() => {}),
  );
});

async function navigate(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const { pathname } = new URL(request.url);
    const pages = await caches.open(PAGES);
    // Com o aparelho no modo criança, sem rede também só a tela das missões abre.
    if (pathname !== KIDS && (await pages.match(KIDS))) return Response.redirect(KIDS);
    if (pathname === "/") return Response.redirect(SHELLS[0]);
    const shell = SHELLS.includes(pathname) ? await pages.match(pathname) : undefined;
    if (!shell && /^\/treinos(\/|$)/.test(pathname)) {
      // Fichas e Exercícios têm tela de leitura sem rede; as outras partes levam para a de treinar.
      const saved = savedTarget(pathname);
      if (saved && (await pages.match(SAVED))) return Response.redirect(saved);
      if (await pages.match(TRAIN)) return Response.redirect(TRAIN);
    }
    const fallback = shell ?? (await pages.match(OFFLINE));
    if (fallback) return fallback;
    throw error;
  }
}

async function fromCache(request) {
  const cache = await caches.open(STATIC);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

// Todo push mostra um aviso: o iPhone cancela a permissão de quem recebe sem mostrar.
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    // Conteúdo ilegível: mostra o aviso genérico.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || "Aurevo", {
      body: message.body || "Você tem um aviso.",
      tag: message.tag,
      icon: "/apple-icon",
      data: { url: message.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/hoje", self.location.origin);
  // Só telas da própria Aurevo.
  const url = target.origin === self.location.origin ? target.href : self.location.origin;
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      return open.navigate(url).catch(() => self.clients.openWindow(url));
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") event.respondWith(navigate(request));
  // Arquivos com hash no nome nunca mudam. /api nunca é guardada.
  else if (url.pathname.startsWith("/_next/static/")) event.respondWith(fromCache(request));
});
