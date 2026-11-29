"use client";

/** A parte dos avisos que vive no navegador deste aparelho. */

/** Entrar no modo criança desliga os avisos aqui; esta marca os religa na volta do adulto. */
const RESUME_KEY = "aurevo-push-resume";

export const pushSupported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** No iPhone e no iPad, só funciona com o app aberto pela Tela de Início. */
export const isAppleMobile = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

function bytesOf(base64Url: string) {
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64Url.length / 4) * 4, "=");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export function serialize(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON();
  return { endpoint: endpoint ?? "", p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" };
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Deve ser chamada direto de um toque: é quando o navegador aceita pedir a permissão. */
export async function subscribeDevice(publicKey: string): Promise<PushSubscription | "denied"> {
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: bytesOf(publicKey),
  });
}

/** Cancela no navegador e devolve o endereço, para tirar também do servidor. */
export async function unsubscribeDevice(): Promise<string | null> {
  const subscription = await currentSubscription();
  if (!subscription) return null;
  await subscription.unsubscribe();
  return subscription.endpoint;
}

export const rememberToResume = (yes: boolean) => {
  try {
    if (yes) localStorage.setItem(RESUME_KEY, "1");
    else localStorage.removeItem(RESUME_KEY);
  } catch {
    // Sem armazenamento, a pessoa religa na tela de Avisos.
  }
};

export const shouldResume = () => {
  try {
    return localStorage.getItem(RESUME_KEY) === "1";
  } catch {
    return false;
  }
};
