/** Os tipos de link que o Supabase manda por e-mail e a Aurevo sabe confirmar. */
export const CONFIRM_KINDS = {
  signup: {
    title: "Confirmar seu e-mail",
    text: "Falta só um passo para começar a usar a Aurevo.",
    button: "Confirmar meu e-mail",
  },
  recovery: {
    title: "Criar uma senha nova",
    text: "Toque no botão para escolher uma senha nova para a sua conta.",
    button: "Escolher a senha nova",
  },
  magiclink: {
    title: "Entrar na Aurevo",
    text: "Toque no botão para entrar na sua conta, sem digitar a senha.",
    button: "Entrar agora",
  },
  invite: {
    title: "Aceitar o convite",
    text: "Alguém convidou você para a Aurevo. Toque no botão para ativar a sua conta.",
    button: "Ativar minha conta",
  },
  email_change: {
    title: "Confirmar o novo e-mail",
    text: "Toque no botão para trocar o e-mail da sua conta por este.",
    button: "Confirmar o novo e-mail",
  },
  email: {
    title: "Confirmar seu e-mail",
    text: "Falta só um passo para começar a usar a Aurevo.",
    button: "Confirmar meu e-mail",
  },
} as const;

export type ConfirmType = keyof typeof CONFIRM_KINDS;

export const isConfirmType = (value: string | undefined): value is ConfirmType =>
  value !== undefined && Object.hasOwn(CONFIRM_KINDS, value);

/** Marca que a pessoa chegou pelo link de redefinição: só então a tela de senha nova abre. */
export const RECOVERY_COOKIE = "aurevo-redefinir";
/** Quanto tempo vale, em segundos. */
export const RECOVERY_SECONDS = 15 * 60;
