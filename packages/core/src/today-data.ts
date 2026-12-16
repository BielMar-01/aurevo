/** O formato dos dados que o aparelho guarda para a tela Hoje e as telas que funcionam sem internet. */
import type { ArtKey } from "./art";
import type { Modality, Muscle, SheetEntry } from "./workout";
import type { LastSets, SavedWorkout } from "./workout-session";
import type { HabitGoal, Tracker } from "./habit";
import type { DayPeriod } from "./period";
import type { TaskRepeat } from "./recurrence";
import type { TaskStep } from "./task-extras";
import type { BoughtItem } from "./shopping";
import type { RecipeStep } from "./recipe";
import type { CoupleAnswer, CoupleMark } from "./couple-day";
import type { SharedSpace } from "./sync-operations";

/** Presentes só quando o item é compartilhado. */
export interface Sharing {
  shared?: boolean;
  /** Ausente no que foi guardado quando só havia o Casal. */
  space?: SharedSpace;
  /** Quem criou, quando não foi a própria pessoa. */
  author?: string | null;
  canDelete?: boolean;
}

export interface Task extends Sharing {
  id: string;
  title: string;
  dueAt: string | null;
  /** "HH:MM" quando a tarefa tem horário. */
  time?: string | null;
  doneAt: string | null;
  createdAt: string;
  repeat?: TaskRepeat | null;
  every?: number | null;
  weekdays?: number[] | null;
  until?: string | null;
  /** Id de quem está com a vez. */
  assignee?: string | null;
  rotation?: string[] | null;
  /** Dia combinado de uma repetição mensal. */
  repeatDay?: number | null;
  /** Período do dia escolhido; sem ele, vale o do horário. */
  period?: DayPeriod | null;
  /** "work" para a área de trabalho; sem ela, pessoal. */
  area?: "work" | null;
  /** "photo:caminho" quando há uma foto anexada. */
  image?: string | null;
  /** Subtarefa: o id da tarefa mãe. */
  parentId?: string | null;
  tags?: string[] | null;
  steps?: TaskStep[] | null;
  /** A tarefa que gerou esta. */
  previousId?: string | null;
}

export interface ListItem extends Sharing {
  id: string;
  /** Chave de uma lista fixa ou id de uma lista criada. */
  list: string;
  title: string;
  quantity?: string | null;
  priceCents: number | null;
  /** "art:nome" ou "photo:caminho". */
  image?: string | null;
  doneAt: string | null;
  createdAt: string;
}

export interface UserList extends Sharing {
  id: string;
  name: string;
  /** Cada item pode ter um preço estimado. */
  priced: boolean;
  /** Chave da galeria; sem ela, a lista fica sem ícone. */
  icon?: ArtKey | null;
  /** Receita: tem passo a passo além dos ingredientes. */
  recipe?: boolean;
  steps?: RecipeStep[];
  createdAt: string;
}

export interface Person {
  id: string;
  name: string;
}

export interface Habit extends HabitGoal, Sharing {
  id: string;
  title: string;
  /** Os dias que a própria pessoa marcou. */
  days: string[];
  tracker?: Tracker | null;
  /** Período do dia escolhido. */
  period?: DayPeriod | null;
  /** "work" para a área de trabalho; sem ela, pessoal. */
  area?: "work" | null;
  /** Horário do lembrete ("HH:MM"). */
  reminder?: string | null;
  /** "art:nome" ou "photo:caminho". */
  image?: string | null;
  /** Anotações da própria pessoa, por dia. */
  notes?: Record<string, string>;
  /** Numa meta compartilhada: quanto as outras pessoas fizeram em cada dia do período. */
  othersByDay?: Record<string, number>;
  /** Quanto a própria pessoa fez em cada dia marcado. */
  amounts?: Record<string, number>;
  /** Numa meta compartilhada: quanto cada outra pessoa fez no período. */
  others?: { name: string; total: number }[];
  /** Nome de quem mais marcou hoje, num hábito compartilhado. */
  doneToday?: string[];
  createdAt: string;
}

/** Os blocos de Hoje que dá para esconder. */
export const TODAY_CARDS = {
  tasks: { label: "Tarefas de hoje", hint: "O atrasado, o do dia e o que não tem data." },
  habits: { label: "Hábitos de hoje", hint: "O que vale marcar hoje e as metas em andamento." },
  money: { label: "Dinheiro livre", hint: "O valor realmente livre e os alertas. Esconda se não quiser ele à vista." },
  bills: { label: "Contas a vencer", hint: "As atrasadas e as dos próximos 7 dias." },
  lists: { label: "Listas", hint: "Quantos itens faltam em cada uma." },
  workouts: { label: "Treinos", hint: "O atalho para treinar. Um treino em andamento aparece mesmo assim." },
  week: { label: "Resumo da semana", hint: "O atalho para os últimos e os próximos 7 dias." },
} as const;
export type TodayCard = keyof typeof TODAY_CARDS;

/** O que é preciso para treinar sem internet. */
export interface WorkoutData {
  plans: {
    id: string;
    name: string;
    entries: SheetEntry[];
    space?: SharedSpace | null;
    author?: string | null;
    /** Ficha mãe: só guarda subfichas. Ausente no que foi guardado antes. */
    group?: boolean;
    /** Subficha: o id da ficha mãe. */
    parentId?: string | null;
  }[];
  custom: { id: string; name: string; muscle: Muscle; modality: Modality; description?: string | null }[];
  /** Os exercícios para os quais a pessoa guardou uma foto (RN-214). Ausente no que foi guardado antes. */
  photos?: string[];
  /** A última vez de cada exercício, para já vir com a carga. */
  last: LastSets;
  /** Os treinos mais recentes da própria pessoa, do mais novo para o mais antigo. */
  recent: SavedWorkout[];
  /** Os treinos dos últimos dias, para o resumo da semana. Ausente no que foi guardado antes. */
  week?: { id: string; startedAt: string; seconds: number }[];
  /** O hábito marcado ao guardar um treino; null ou ausente: nenhum. */
  habitId?: string | null;
}

export const RECENT_WORKOUTS = 10;

/** Um texto do diário ou da reflexão do devocional (RN-216). */
export interface JournalData {
  kind: "diary" | "devotional";
  /** AAAA-MM-DD. */
  day: string;
  body: string;
  updatedAt: string;
}

export interface TodayData {
  /** Já passou pela recepção. Ausente no que foi guardado antes dela: vale como já recebida. */
  welcomed?: boolean;
  /** Dispensou os primeiros passos. */
  checklistHidden?: boolean;
  /** Tem pelo menos uma conta no Dinheiro. */
  hasAccounts?: boolean;
  /** Ausente no que foi guardado antes dos treinos. */
  workouts?: WorkoutData;
  /** O que a pessoa escolheu não ver em Hoje. Ausente no que foi guardado antes. */
  hiddenToday?: TodayCard[];
  /** Separar tarefas e hábitos por manhã, tarde e noite. Ausente no que foi guardado antes: desligado. */
  dayPeriods?: boolean;
  /** Mini devocional ligado (recurso opcional). Ausente ou false: nada dele aparece. */
  devotional?: boolean;
  /** Os dias em que a pessoa fez o devocional. Só vem com o devocional ligado. */
  devotionalDays?: string[];
  /** Diário e reflexões dos últimos dias, para abrir sem internet. Ausente no que foi guardado antes. */
  journal?: JournalData[];
  /** Só em quem está num espaço de Casal: o que cada um já marcou no Dia do casal. */
  coupleDay?: { spaceId: string; mine: CoupleMark[]; partner: CoupleMark[]; answers?: CoupleAnswer[] } | null;
  tasks: Task[];
  habits: Habit[];
  /** Ausente no que foi guardado antes das listas. */
  listItems?: ListItem[];
  lists?: UserList[];
  /** O que já foi comprado antes, para sugerir. Ausente no que foi guardado antes. */
  bought?: BoughtItem[];
  /** null: a pessoa não tem espaço de Casal. partnerName null: ainda sem a outra pessoa. */
  couple?: { partnerName: string | null; people?: Person[] } | null;
  /** null: a pessoa não está numa Família. */
  family?: { otherNames: string[]; people?: Person[] } | null;
  /** Missões do Modo Kids esperando a aprovação desta pessoa. */
  awaitingMissions?: number;
  /** O primeiro nome, para a saudação. Ausente no que foi guardado antes. */
  firstName?: string;
  /** Onde nasce o que é novo. null: a pessoa não escolheu. */
  defaultShare?: SharedSpace | "personal" | null;
}
