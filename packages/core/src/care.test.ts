import { describe, expect, it } from "vitest";
import { careKindOf, carePlan, CARE_TEMPLATES } from "./care";

describe("casa e pets", () => {
  it("monta um cuidado da casa repetido a cada 6 meses", () => {
    const plan = carePlan("home", CARE_TEMPLATES.home[0]!, "", "2026-12-10", "2026-12-03");
    expect(plan).toEqual({ title: "Trocar o filtro de água", tags: ["casa"], day: "2026-12-10", repeat: "monthly", every: 6 });
  });
  it("põe o nome do bicho no título e como etiqueta", () => {
    const plan = carePlan("pet", CARE_TEMPLATES.pet[0]!, "  Rex  ", "2026-12-10", "2026-12-03");
    expect(plan.title).toBe("Vacina anual — Rex");
    expect(plan.tags).toEqual(["pet", "rex"]);
    expect(plan.every).toBe(12);
  });
  it("repete todo mês sem intervalo extra quando o cuidado é mensal", () => {
    const monthly = CARE_TEMPLATES.pet.find((t) => t.everyMonths === 1)!;
    const plan = carePlan("pet", monthly, "Mel", "2026-12-10", "2026-12-03");
    expect(plan.repeat).toBe("monthly");
    expect(plan.every).toBeUndefined();
  });
  it("avisa a garantia 30 dias antes e diz quando ela vence", () => {
    const plan = carePlan("warranty", CARE_TEMPLATES.warranty[0]!, "Geladeira", "2027-03-15", "2026-12-03");
    expect(plan.title).toBe("Garantia de Geladeira vence em 15/03/2027");
    expect(plan.day).toBe("2027-02-13");
    expect(plan.repeat).toBeUndefined();
  });
  it("garantia que vence em menos de 30 dias avisa hoje", () => {
    expect(carePlan("warranty", CARE_TEMPLATES.warranty[0]!, "TV", "2026-12-20", "2026-12-03").day).toBe("2026-12-03");
  });
  it("limita o nome e reconhece o tipo pela etiqueta", () => {
    expect(carePlan("home", CARE_TEMPLATES.home[0]!, "x".repeat(200), "2026-12-10", "2026-12-03").title.length).toBeLessThanOrEqual(100);
    expect(careKindOf(["pet", "rex"])).toBe("pet");
    expect(careKindOf(["trabalho"])).toBeNull();
    expect(careKindOf(null)).toBeNull();
  });
});
