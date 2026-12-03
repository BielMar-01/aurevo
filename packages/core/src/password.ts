/** Regras de senha (documento mestre, seção 13), usadas no navegador e no servidor. */
export const PASSWORD_RULES = [
  { id: "length", label: "Pelo menos 8 caracteres", test: (v: string) => v.length >= 8 },
  { id: "lower", label: "Uma letra minúscula", test: (v: string) => /\p{Ll}/u.test(v) },
  { id: "upper", label: "Uma letra maiúscula", test: (v: string) => /\p{Lu}/u.test(v) },
  { id: "digit", label: "Um número", test: (v: string) => /\d/.test(v) },
  { id: "special", label: "Um caractere especial", test: (v: string) => /[^\p{L}\d\s]/u.test(v) },
] as const;

export function isStrongPassword(value: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(value));
}

/** O Supabase guarda a senha com bcrypt, que só lê os primeiros 72 bytes: mais que isso é recusado. */
export const PASSWORD_MAX_BYTES = 72;
export const isPasswordTooLong = (value: string) => new TextEncoder().encode(value).length > PASSWORD_MAX_BYTES;

/** O mais que se aceita ler num campo de entrada, para um texto gigante nem chegar ao serviço. */
export const LOGIN_FIELD_MAX = 256;

export const EMAIL_MAX = 254;
/** Formato mínimo de um e-mail: quem confere de verdade é o envio do link. */
export function isPlausibleEmail(value: string): boolean {
  return value.length <= EMAIL_MAX && /^[^\s@\p{Cc}]+@[^\s@\p{Cc}]+\.[^\s@\p{Cc}]+$/u.test(value);
}
