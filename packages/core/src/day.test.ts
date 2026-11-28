import { describe, expect, it } from "vitest";
import { dueAtFromDay, dueStatus, startOfDay, todayInSaoPaulo } from "./day";

describe("datas em São Paulo", () => {
  it("depois das 21h em São Paulo o dia ainda não virou", () => {
    expect(todayInSaoPaulo(new Date("2026-11-28T02:59:00Z"))).toBe("2026-11-27");
    expect(todayInSaoPaulo(new Date("2026-11-28T03:00:00Z"))).toBe("2026-11-28");
  });

  it("monta o início do dia e o prazo", () => {
    expect(startOfDay("2026-11-27")).toBe("2026-11-27T00:00:00-03:00");
    expect(dueAtFromDay("2026-11-27")).toBe("2026-11-27T12:00:00-03:00");
  });

  it.each(["", "27/11/2026", "2026-02-30", "2026-13-01"])("recusa a data %j", (day) => {
    expect(dueAtFromDay(day)).toBeNull();
  });

  it.each([
    ["2026-11-26", "overdue"],
    ["2026-11-27", "today"],
    ["2026-11-28", "upcoming"],
  ])("prazo %s é %s", (day, status) => {
    expect(dueStatus(dueAtFromDay(day)!, new Date("2026-11-27T20:00:00Z"))).toBe(status);
  });
});
