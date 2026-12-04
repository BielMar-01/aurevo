import type { GroupFeed } from "./group";

/**
 * Desafios de grupo (RN-164): uma meta por pessoa num período curto, para fazer junto. Conta só o que
 * cada pessoa já escolheu mostrar ao grupo (group_feed); não há ranking, e quem não compartilha o que
 * o desafio mede simplesmente aparece sem andamento.
 */
export const CHALLENGE_METRICS = {
  workouts: { label: "Treinos", unit: "treinos" },
  habit_marks: { label: "Marcações de hábitos", unit: "marcações" },
} as const;
export type ChallengeMetric = keyof typeof CHALLENGE_METRICS;
export const isChallengeMetric = (value: unknown): value is ChallengeMetric =>
  typeof value === "string" && Object.hasOwn(CHALLENGE_METRICS, value);

export const MAX_CHALLENGE_DAYS = 60;
export const MAX_CHALLENGE_TARGET = 200;

export interface Challenge {
  id: string;
  title: string;
  metric: ChallengeMetric;
  target: number;
  startDay: string;
  endDay: string;
}

export interface MemberProgress {
  memberId: string;
  name: string;
  isMe: boolean;
  count: number;
  /** 0 a 100, limitado. */
  percent: number;
  /** A pessoa não compartilha o que o desafio mede. */
  hidden: boolean;
}

export interface ChallengeProgress {
  state: "before" | "running" | "done";
  daysLeft: number;
  members: MemberProgress[];
  /** O que o grupo fez (cada pessoa limitada à própria meta) e o que seria o total. */
  teamCount: number;
  teamTarget: number;
}

const diff = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
const inRange = (day: string, challenge: Challenge) => day >= challenge.startDay && day <= challenge.endDay;

export function challengeProgress(challenge: Challenge, feed: GroupFeed): ChallengeProgress {
  const members = feed.members.map<MemberProgress>((m) => {
    const hidden = challenge.metric === "workouts" ? !m.workouts_shared : m.habits.length === 0;
    const count =
      challenge.metric === "workouts"
        ? m.workouts.filter((w) => inRange(w.day, challenge)).length
        : m.habits.reduce((n, h) => n + h.days.filter((d) => inRange(d, challenge)).length, 0);
    return {
      memberId: m.member_id,
      name: m.name,
      isMe: m.is_me,
      count,
      percent: Math.min(100, Math.round((count / challenge.target) * 100)),
      hidden,
    };
  });
  const state = feed.today < challenge.startDay ? "before" : feed.today > challenge.endDay ? "done" : "running";
  return {
    state,
    daysLeft: state === "done" ? 0 : diff(feed.today < challenge.startDay ? challenge.startDay : feed.today, challenge.endDay) + 1,
    members,
    teamCount: members.reduce((n, m) => n + Math.min(m.count, challenge.target), 0),
    teamTarget: members.length * challenge.target,
  };
}
