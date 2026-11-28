/**
 * Enquanto existe, o aparelho está no modo criança (RN-080): só /kids abre. A sessão é a do
 * responsável, então o bloqueio é feito no servidor (páginas no proxy, API em apiSession).
 */
export const KIDS_COOKIE = "aurevo_kids";
export const KIDS_PATH = "/kids";

/** Longo de propósito: se vencesse sozinho, a criança cairia nas telas do responsável. */
export const KIDS_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;
