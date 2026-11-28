/** Convite guardado enquanto a pessoa entra ou cria a conta. */
export const INVITE_COOKIE = "aurevo_invite";

// O formato fechado impede que o valor guardado vire um destino qualquer.
const CODE = /^AUR-[A-Z0-9-]{4,40}$/;

export function normalizeInviteCode(text: string): string | null {
  const code = text.trim().toUpperCase();
  return CODE.test(code) ? code : null;
}

export function inviteCodeFromPath(pathname: string): string | null {
  const match = /^\/convite\/([^/]+)$/.exec(pathname);
  return match ? normalizeInviteCode(match[1]!) : null;
}
