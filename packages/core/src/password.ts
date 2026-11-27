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
