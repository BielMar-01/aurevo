/** Avisos (RN-110 a RN-113). Quem decide o que avisar é o banco. */

export const NOTIFICATION_KINDS = {
  bills: { label: "Contas a vencer", hint: "Na véspera e no dia." },
  tasks: {
    label: "Tarefas",
    hint: "O resumo do dia e o lembrete de cada tarefa no horário marcado.",
  },
  habits: { label: "Hábitos", hint: "Só o que vale no dia e ainda não foi marcado." },
  missions: { label: "Missões do Modo Kids", hint: "Quando uma missão espera a sua aprovação." },
  invites: { label: "Convites aceitos", hint: "Quando alguém entra pelo seu convite." },
  settlements: { label: "Acertos do casal", hint: "Quando a outra pessoa marca um acerto." },
  assigned: {
    label: "Tarefas deixadas com você",
    hint: "Quando alguém do Casal ou da Família passa uma tarefa para você.",
  },
  activity: {
    label: "Novidades no que é compartilhado",
    hint: "Itens que entram nas listas, tarefas e hábitos novos e tarefas concluídas por outra pessoa, juntos num aviso só.",
  },
  weekly: { label: "Resumo da semana", hint: "O que foi feito, as metas e o que vem pela frente." },
  timers: {
    label: "Cronômetros de receita",
    hint: "Quando o cronômetro de um passo acaba, mesmo com o app fechado. Chega também no horário de silêncio.",
  },
} as const;

export type NotificationKind = keyof typeof NOTIFICATION_KINDS;

export interface NotificationPrefs {
  enabled: boolean;
  typesOff: NotificationKind[];
  /** Horas cheias. Início igual ao fim: sem silêncio. */
  quietStart: number;
  quietEnd: number;
  reminderHour: number;
  habitHour: number;
  showValues: boolean;
  /** Dia da semana (0 é domingo) e hora do resumo. */
  weeklyDay: number;
  weeklyHour: number;
  /** Hora do resumo do fim do dia; null: desligado (começa assim). */
  daySummaryHour: number | null;
}

/** Os mesmos padrões de notification_prefs no banco. */
export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: true,
  typesOff: [],
  quietStart: 22,
  quietEnd: 8,
  reminderHour: 9,
  habitHour: 19,
  showValues: false,
  weeklyDay: 0,
  weeklyHour: 18,
  daySummaryHour: null,
};

export function isQuietHour(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

/** Cada serviço tem de ser o domínio inteiro, seguido do caminho: sem porta nem "usuário@". */
const PUSH_ENDPOINT =
  /^https:\/\/(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)\/\S+$/;

/**
 * O servidor faz uma chamada a este endereço, então só valem os serviços de push dos
 * navegadores. O banco usa a mesma regra em push_subscriptions.
 */
export const isPushEndpoint = (value: string) => value.length <= 1000 && PUSH_ENDPOINT.test(value);
