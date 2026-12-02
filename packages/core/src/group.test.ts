import { describe, expect, it } from "vitest";
import {
  cleanGroupName,
  formatWorkoutTime,
  groupTotals,
  lastDays,
  parseGroupFeed,
  summarizeMember,
  type GroupFeed,
} from "./group";

const TODAY = "2026-12-02";
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const feed = (overrides: Partial<GroupFeed["members"][number]> = {}): GroupFeed => ({
  today: TODAY,
  members: [
    {
      member_id: uuid(1),
      name: "Bia",
      is_me: false,
      is_owner: false,
      habits: [],
      workouts_shared: false,
      workouts: [],
      ...overrides,
    },
  ],
});

describe("parseGroupFeed", () => {
  it("aceita o que o banco devolve e recusa o resto", () => {
    expect(parseGroupFeed(feed())).not.toBeNull();
    expect(parseGroupFeed({ today: "ontem", members: [] })).toBeNull();
    expect(parseGroupFeed(null)).toBeNull();
    expect(parseGroupFeed({ today: TODAY, members: [{ name: "x" }] })).toBeNull();
  });

  it("ignora campos que não existem no resumo (carga, repetição)", () => {
    const raw = feed({
      workouts_shared: true,
      workouts: [{ day: TODAY, seconds: 60, sets: 2, load_g: 80000, reps: 8 } as never],
    });
    const parsed = parseGroupFeed(raw)!;
    expect(JSON.stringify(parsed)).not.toMatch(/load_g|reps/);
  });
});

describe("summarizeMember", () => {
  it("conta a sequência, o dia de hoje e a semana de um hábito diário", () => {
    const days = ["2026-11-30", "2026-12-01", TODAY];
    const m = summarizeMember(
      feed({ habits: [{ id: uuid(2), title: "Correr", days }] }).members[0]!,
      TODAY,
    );
    const habit = m.habits[0]!;
    expect(habit.streak).toBe(3);
    expect(habit.markedToday).toBe(true);
    expect(habit.week).toBe(3);
    expect(habit.strip).toHaveLength(14);
    expect(habit.strip.slice(-3)).toEqual([true, true, true]);
    expect(habit.goal).toBeNull();
  });

  it("a sequência continua enquanto hoje não é marcado", () => {
    const m = summarizeMember(
      feed({ habits: [{ id: uuid(2), title: "Ler", days: ["2026-11-30", "2026-12-01"] }] }).members[0]!,
      TODAY,
    );
    expect(m.habits[0]!.streak).toBe(2);
    expect(m.habits[0]!.markedToday).toBe(false);
  });

  it("meta com quantidade mostra progresso e ritmo, sem sequência", () => {
    const m = summarizeMember(
      feed({
        habits: [
          {
            id: uuid(3),
            title: "Ler 12 livros",
            days: [TODAY],
            tracker: { target: 12, unit: "livros", start: "2026-01-01", end: "2026-12-31", mode: "each" },
            done: 11,
          },
        ],
      }).members[0]!,
      TODAY,
    );
    const goal = m.habits[0]!.goal!;
    expect(goal).toMatchObject({ done: 11, target: 12, unit: "livros", percent: 92, complete: false });
    expect(goal.ahead).toBe(0); // no dia 336 de 365, o ritmo esperado é 11 de 12
    expect(m.habits[0]!.streak).toBe(0);
  });

  it("limita o progresso a 100% quando a meta passa", () => {
    const m = summarizeMember(
      feed({
        habits: [
          { id: uuid(3), title: "X", days: [], tracker: { target: 10, start: "2026-01-01", end: "2026-12-31", mode: "each" }, done: 15 },
        ],
      }).members[0]!,
      TODAY,
    );
    expect(m.habits[0]!.goal).toMatchObject({ percent: 100, complete: true });
  });

  it("treinos: dias, tempo e séries dos últimos 7 dias, só se a pessoa compartilha", () => {
    const workouts = [
      { day: "2026-11-20", seconds: 1800, sets: 9 }, // fora da semana
      { day: "2026-11-30", seconds: 3000, sets: 12 },
      { day: TODAY, seconds: 2400, sets: 10 },
      { day: TODAY, seconds: 600, sets: 3 },
    ];
    const m = summarizeMember(feed({ workouts_shared: true, workouts }).members[0]!, TODAY);
    expect(m.workouts.week).toEqual({ count: 3, days: 2, seconds: 6000, sets: 25 });
    expect(m.workouts.strip.at(-1)).toBe(true);
    expect(m.sharesNothing).toBe(false);
  });

  it("quem não escolheu nada aparece como tal", () => {
    expect(summarizeMember(feed().members[0]!, TODAY).sharesNothing).toBe(true);
  });
});

describe("totais e textos", () => {
  it("soma o grupo", () => {
    const a = summarizeMember(
      feed({ habits: [{ id: uuid(2), title: "A", days: [TODAY, "2026-12-01"] }] }).members[0]!,
      TODAY,
    );
    const b = summarizeMember(
      feed({ workouts_shared: true, workouts: [{ day: "2026-12-01", seconds: 600, sets: 4 }] }).members[0]!,
      TODAY,
    );
    expect(groupTotals([a, b])).toEqual({ habitMarks: 2, workouts: 1, activeToday: 1 });
  });

  it("lastDays termina em hoje", () => {
    expect(lastDays(TODAY, 3)).toEqual(["2026-11-30", "2026-12-01", TODAY]);
  });

  it("formata o tempo de treino", () => {
    expect(formatWorkoutTime(0)).toBe("0 min");
    expect(formatWorkoutTime(45 * 60)).toBe("45 min");
    expect(formatWorkoutTime(60 * 60)).toBe("1h");
    expect(formatWorkoutTime(130 * 60)).toBe("2h10");
  });

  it("limpa o nome do grupo", () => {
    expect(cleanGroupName("  Corrida   da  turma ")).toBe("Corrida da turma");
    expect(cleanGroupName("a")).toBeNull();
    expect(cleanGroupName("x".repeat(41))).toBeNull();
  });
});
