export const brDay = (day: string) => day.split("-").reverse().join("/");

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "UTC" });
const long = format({ month: "long" });
const short = format({ month: "short" });
const at = (month: string) => new Date(`${month}-01T12:00:00Z`);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "2027-03" vira "Março de 2027". */
export const monthLabel = (month: string) => `${capital(long.format(at(month)))} de ${month.slice(0, 4)}`;
export const monthShort = (month: string) => capital(short.format(at(month)).replace(".", ""));
