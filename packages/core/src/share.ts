/** Cartões para compartilhar conquistas nas redes (RN-175). Só texto e números que a pessoa escolhe mostrar. */

export const SHARE_FORMATS = {
  feed: { label: "Instagram (feed)", width: 1080, height: 1350 },
  story: { label: "Instagram (stories)", width: 1080, height: 1920 },
  wide: { label: "LinkedIn", width: 1200, height: 627 },
} as const;
export type ShareFormat = keyof typeof SHARE_FORMATS;

export type ShareCard =
  | { kind: "week"; tasks: number; marks: number; workouts: number }
  | { kind: "day"; tasks: number; marks: number; workouts: number }
  | { kind: "streak"; title: string; count: number; unit: "dias" | "semanas" }
  | { kind: "goal"; title: string }
  | { kind: "workout"; name: string; minutes: number; sets: number };

export interface CardText {
  /** Linha de cima, em letras pequenas. */
  eyebrow: string;
  /** O destaque: um número ou uma frase curta. */
  headline: string;
  /** O que o destaque quer dizer. */
  label: string;
  /** Detalhes, uma linha cada. */
  lines: string[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

export function cardText(card: ShareCard): CardText {
  switch (card.kind) {
    case "week": {
      const done = card.tasks + card.marks + card.workouts;
      return {
        eyebrow: "Minha semana",
        headline: String(done),
        label: done === 1 ? "coisa feita em 7 dias" : "coisas feitas em 7 dias",
        lines: [
          plural(card.tasks, "tarefa feita", "tarefas feitas"),
          plural(card.marks, "marcação de hábito", "marcações de hábitos"),
          ...(card.workouts > 0 ? [plural(card.workouts, "treino", "treinos")] : []),
        ],
      };
    }
    case "day": {
      const done = card.tasks + card.marks + card.workouts;
      return {
        eyebrow: "Meu dia",
        headline: String(done),
        label: done === 1 ? "coisa feita hoje" : "coisas feitas hoje",
        lines: [
          ...(card.tasks > 0 ? [plural(card.tasks, "tarefa feita", "tarefas feitas")] : []),
          ...(card.marks > 0 ? [plural(card.marks, "hábito marcado", "hábitos marcados")] : []),
          ...(card.workouts > 0 ? [plural(card.workouts, "treino", "treinos")] : []),
        ],
      };
    }
    case "streak":
      return {
        eyebrow: "Constância",
        headline: String(card.count),
        label: card.unit === "dias" ? (card.count === 1 ? "dia seguido" : "dias seguidos") : card.count === 1 ? "semana seguida" : "semanas seguidas",
        lines: [clip(card.title, 60)],
      };
    case "goal":
      return { eyebrow: "Meta cumprida", headline: "Consegui!", label: clip(card.title, 70), lines: [] };
    case "workout":
      return {
        eyebrow: "Treino feito",
        headline: String(card.minutes),
        label: card.minutes === 1 ? "minuto de treino" : "minutos de treino",
        lines: [clip(card.name, 60), ...(card.sets > 0 ? [plural(card.sets, "série feita", "séries feitas")] : [])],
      };
  }
}

/** A legenda sugerida; a pessoa pode editar antes de publicar. */
export function captionFor(card: ShareCard, url: string): string {
  const tags = "#aurevo #habitos #produtividade";
  switch (card.kind) {
    case "week": {
      const text = cardText(card);
      return `Minha semana: ${text.lines.join(", ")}. Um passo de cada vez. ${url} ${tags}`;
    }
    case "day": {
      const text = cardText(card);
      return `Meu dia: ${text.lines.join(", ")}. Um passo de cada vez. ${url} ${tags}`;
    }
    case "streak":
      return `${card.count} ${card.unit} seguidos em "${clip(card.title, 60)}". A constância vence a motivação. ${url} ${tags}`;
    case "goal":
      return `Meta cumprida: ${clip(card.title, 70)}. Obrigado a quem acompanhou. ${url} ${tags}`;
    case "workout":
      return `Treino feito: ${clip(card.name, 60)}, ${plural(card.minutes, "minuto", "minutos")}. ${url} #aurevo #treino #saude`;
  }
}

/** Os endereços de compartilhar de cada rede. O texto vai na URL; a imagem a pessoa anexa (as redes não aceitam anexo por link). */
export const SOCIAL_TARGETS = [
  { key: "x", label: "X", href: (text: string, url: string) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}` },
  { key: "linkedin", label: "LinkedIn", href: (_text: string, url: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}` },
  { key: "facebook", label: "Facebook", href: (text: string, url: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}` },
  { key: "whatsapp", label: "WhatsApp", href: (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}` },
  { key: "telegram", label: "Telegram", href: (text: string, url: string) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}` },
] as const;
