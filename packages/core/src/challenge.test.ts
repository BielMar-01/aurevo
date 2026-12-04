import { describe, expect, it } from "vitest";
import { challengeProgress, type Challenge } from "./challenge";
import type { GroupFeed } from "./group";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const feed: GroupFeed = {
  today: "2026-12-10",
  members: [
    {
      member_id: id(1), name: "Ana", is_me: true, is_owner: true, workouts_shared: true,
      habits: [{ id: id(5), title: "Água", days: ["2026-12-01", "2026-12-08", "2026-12-09", "2026-12-10"] }],
      workouts: [{ day: "2026-12-01", seconds: 1, sets: 1 }, { day: "2026-12-08", seconds: 1, sets: 1 }, { day: "2026-12-10", seconds: 1, sets: 1 }],
    },
    { member_id: id(2), name: "Bia", is_me: false, is_owner: false, workouts_shared: false, habits: [], workouts: [] },
  ],
};
const base: Challenge = { id: "c", title: "30 dias", metric: "workouts", target: 2, startDay: "2026-12-05", endDay: "2026-12-14" };

describe("desafios de grupo", () => {
  it("conta só o período e limita ao teto na equipe", () => {
    const p = challengeProgress(base, feed);
    expect(p.members[0]).toMatchObject({ count: 2, percent: 100, hidden: false });
    expect(p.members[1]).toMatchObject({ count: 0, percent: 0, hidden: true });
    expect(p.teamCount).toBe(2);
    expect(p.teamTarget).toBe(4);
    expect(p.state).toBe("running");
    expect(p.daysLeft).toBe(5);
  });
  it("não passa de 100% por pessoa", () => {
    expect(challengeProgress({ ...base, target: 1 }, feed).members[0]!.percent).toBe(100);
    expect(challengeProgress({ ...base, target: 1 }, feed).teamCount).toBe(1);
  });
  it("conta marcações de hábitos no período", () => {
    const p = challengeProgress({ ...base, metric: "habit_marks", target: 10 }, feed);
    expect(p.members[0]).toMatchObject({ count: 3, percent: 30, hidden: false });
    expect(p.members[1]!.hidden).toBe(true);
  });
  it("sabe se não começou ou acabou", () => {
    expect(challengeProgress({ ...base, startDay: "2026-12-12", endDay: "2026-12-20" }, feed)).toMatchObject({ state: "before", daysLeft: 9 });
    expect(challengeProgress({ ...base, startDay: "2026-12-01", endDay: "2026-12-09" }, feed)).toMatchObject({ state: "done", daysLeft: 0 });
  });
});
