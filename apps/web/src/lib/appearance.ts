/** Aparência deste aparelho: tema e menu lateral. Fica só no navegador. */

export const THEMES = { light: "Claro", dark: "Escuro", system: "Automático" } as const;
export type Theme = keyof typeof THEMES;

const THEME_KEY = "aurevo-theme";
const MENU_KEY = "aurevo-menu";
/** Cor da barra do navegador em cada tema. */
const BAR = { light: "#f3eee2", dark: "#151a23" };

/** Roda no <head>, antes do React. */
export const APPEARANCE_SCRIPT = `(function(){try{
var t=localStorage.getItem("${THEME_KEY}")||"light";
var d=document.documentElement;d.dataset.theme=t;
d.dataset.menu=localStorage.getItem("${MENU_KEY}")||"open";
var dark=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);
var m=document.querySelector('meta[name="theme-color"]');if(m)m.content=dark?"${BAR.dark}":"${BAR.light}";
}catch(e){}})()`;

const listeners = new Set<() => void>();
export function subscribeAppearance(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const currentTheme = (): Theme => {
  const value = document.documentElement.dataset.theme;
  return value === "dark" || value === "system" ? value : "light";
};
export const menuClosed = () => document.documentElement.dataset.menu === "closed";

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sem armazenamento, a escolha vale só enquanto a página estiver aberta.
  }
  for (const listener of listeners) listener();
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  const dark =
    theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = dark ? BAR.dark : BAR.light;
  save(THEME_KEY, theme);
}

export function setMenuClosed(closed: boolean) {
  document.documentElement.dataset.menu = closed ? "closed" : "open";
  save(MENU_KEY, closed ? "closed" : "open");
}
