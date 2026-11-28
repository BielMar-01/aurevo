import { cookies } from "next/headers";
import { INVITE_COOKIE, normalizeInviteCode } from "@/lib/invite";

/** Quem chegou por um convite volta para ele depois de entrar. */
export async function afterSignInPath(): Promise<string> {
  const code = normalizeInviteCode((await cookies()).get(INVITE_COOKIE)?.value ?? "");
  return code ? `/convite/${code}` : "/hoje";
}
