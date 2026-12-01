/** Conversa com public/sw.js. Em desenvolvimento o service worker fica desligado. */
const enabled = () => process.env.NODE_ENV === "production" && "serviceWorker" in navigator;

let saved = false;

/**
 * Guarda as telas que funcionam sem rede e os arquivos que elas usaram. O servidor só entrega
 * cada tela a quem pode vê-la: as outras vêm com redirecionamento e não são guardadas.
 */
export async function saveOfflineShell() {
  if (!enabled() || saved) return;
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;
  const assets = performance
    .getEntriesByType("resource")
    .map((entry) => new URL(entry.name))
    .filter((url) => url.origin === location.origin && url.pathname.startsWith("/_next/static/"))
    .map((url) => url.pathname + url.search);
  registration.active?.postMessage({ type: "save-shell", assets });
  saved = true;
}

export async function forgetOfflineShell() {
  // Direto no Cache Storage: funciona mesmo antes de o service worker assumir a página.
  saved = false;
  if (!("caches" in window)) return;
  // Só as telas da conta; o aviso de "sem conexão" continua disponível.
  const pages = await caches.open("aurevo-pages-v1");
  // Apaga todas, menos o aviso: uma tela nova guardada pelo service worker não fica para trás.
  const kept = await pages.keys();
  await Promise.all(
    kept
      .filter((request) => new URL(request.url).pathname !== "/offline")
      .map((request) => pages.delete(request)),
  );
}
