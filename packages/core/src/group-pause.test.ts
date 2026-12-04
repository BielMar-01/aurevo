import { describe, expect, it } from "vitest";
import { summarizeMember } from "./group";

const member = (pause: { from: string; to: string } | null) => ({
  member_id: "00000000-0000-4000-8000-000000000001",
  name: "Ana",
  is_me: true,
  is_owner: true,
  workouts_shared: false,
  workouts: [],
  habits: [
    {
      id: "00000000-0000-4000-8000-000000000005",
      title: "Correr",
      pause,
      // Marcou de 1 a 3 e de 7 a 8; ficou de 4 a 6 parada.
      days: ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-07", "2026-12-08"],
    },
  ],
});

describe("sequência do grupo com pausa", () => {
  it("sem pausa, a sequência quebra nos dias parados", () => {
    expect(summarizeMember(member(null), "2026-12-08").habits[0]!.streak).toBe(2);
  });
  it("com pausa nos dias parados, a sequência continua", () => {
    expect(summarizeMember(member({ from: "2026-12-04", to: "2026-12-06" }), "2026-12-08").habits[0]!.streak).toBe(5);
  });
});
