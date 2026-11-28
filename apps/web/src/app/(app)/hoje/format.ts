const timeZone = "America/Sao_Paulo";

const todayFormat = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone,
});
export const formatToday = () => todayFormat.format(new Date());

const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone });
export const formatShortDate = (value: string) => shortDate.format(new Date(value));

const savedAt = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone,
});
export const formatSavedAt = (value: string) => savedAt.format(new Date(value));
