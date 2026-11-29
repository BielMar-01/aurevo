import { isPushEndpoint } from "@aurevo/core";
import { sendNotification } from "web-push";

/** Identifica quem envia, como o padrão VAPID pede. Um endereço do site, sem e-mail de ninguém. */
const SUBJECT = "https://aurevo-one-pied.vercel.app";

export function vapidKeys() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  return publicKey && privateKey ? { publicKey, privateKey } : null;
}

export interface Target {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Caminho dentro do app. */
  url: string;
  tag: string;
}

/** "gone": o aparelho não existe mais no serviço de push e sai da lista. */
export async function sendPush(
  keys: NonNullable<ReturnType<typeof vapidKeys>>,
  target: Target,
  message: PushMessage,
): Promise<"sent" | "gone" | "failed"> {
  if (!isPushEndpoint(target.endpoint)) return "gone";
  try {
    await sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify(message),
      { vapidDetails: { subject: SUBJECT, ...keys }, TTL: 12 * 60 * 60, timeout: 8_000 },
    );
    return "sent";
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    return status === 404 || status === 410 ? "gone" : "failed";
  }
}
