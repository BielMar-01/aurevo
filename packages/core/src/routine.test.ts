import { describe, expect, it } from "vitest";
import { MAX_ROUTINE_TASKS, parseRoutineLines, ROUTINE_DAYS, ROUTINE_PRESETS } from "./routine";

describe("parseRoutineLines", () => {
  it("uma tarefa por linha, sem vazias, marcadores nem repetidas", () => {
    expect(parseRoutineLines("- Arrumar a cama\n\n  Beber água \n* arrumar a cama\n• Café")).toEqual([
      "Arrumar a cama",
      "Beber água",
      "Café",
    ]);
  });
  it("corta em 15 tarefas e em 100 letras", () => {
    const many = Array.from({ length: 20 }, (_, i) => `Tarefa ${i}`).join("\n");
    expect(parseRoutineLines(many)).toHaveLength(MAX_ROUTINE_TASKS);
    expect(parseRoutineLines("x".repeat(150))[0]).toHaveLength(100);
    expect(parseRoutineLines("  \n\n")).toEqual([]);
  });
});

describe("modelos", () => {
  it("cada parte do dia tem um começo que cabe nos limites", () => {
    for (const preset of Object.values(ROUTINE_PRESETS)) {
      expect(parseRoutineLines(preset.lines.join("\n"))).toEqual(preset.lines);
    }
  });
  it("dias úteis e fim de semana não se cruzam", () => {
    const week = new Set<number>(ROUTINE_DAYS.weekdays.weekdays);
    expect(ROUTINE_DAYS.weekend.weekdays.some((d) => week.has(d))).toBe(false);
    expect(ROUTINE_DAYS.all.weekdays).toBeNull();
  });
});
