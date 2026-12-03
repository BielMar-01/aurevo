import { describe, expect, it } from "vitest";
import { buildSteps, hasTag, newStepId, parseTags, stepsProgress, stepsText, tagsInUse } from "./task-extras";

describe("parseTags", () => {
  it("limpa, põe em minúscula e tira repetidas e o #", () => {
    expect(parseTags("Casa, #Saúde  , casa; Trabalho remoto\n#casa")).toEqual(["casa", "saúde", "trabalho remoto"]);
  });
  it("ignora o que não serve e fica com 5", () => {
    expect(parseTags("a, b, c, d, e, f, g")).toEqual(["a", "b", "c", "d", "e"]);
    expect(parseTags("!!!, @x, " + "x".repeat(21) + ", ok")).toEqual(["ok"]);
    expect(parseTags("")).toEqual([]);
    expect(parseTags(" , ,, ")).toEqual([]);
  });
});

describe("etiquetas", () => {
  it("compara sem acento nem maiúscula", () => {
    expect(hasTag(["saúde"], "SAUDE")).toBe(true);
    expect(hasTag(["casa"], "trabalho")).toBe(false);
    expect(hasTag(null, "casa")).toBe(false);
  });
  it("lista as em uso, da mais usada à menos", () => {
    expect(tagsInUse([["casa", "saúde"], ["casa"], null, ["trabalho"], ["saúde", "casa"]])).toEqual(["casa", "saúde", "trabalho"]);
  });
});

describe("etapas", () => {
  let n = 0;
  const id = () => `novo${++n}0000`.slice(0, 8);
  it("uma etapa por linha, sem linhas vazias nem marcadores", () => {
    const steps = buildSteps("- Comprar tinta\n\n  Lixar a parede  \n* Pintar", [], id);
    expect(steps.map((s) => s.title)).toEqual(["Comprar tinta", "Lixar a parede", "Pintar"]);
    expect(steps.every((s) => !s.done)).toBe(true);
  });
  it("mantém o id e o feito de quem não mudou o texto", () => {
    const before = [
      { id: "aaaa1111", title: "Lixar", done: true },
      { id: "bbbb2222", title: "Pintar", done: false },
    ];
    const steps = buildSteps("Pintar\nLixar\nLimpar", before, id);
    expect(steps[0]).toEqual(before[1]);
    expect(steps[1]).toEqual(before[0]);
    expect(steps[2]).toMatchObject({ title: "Limpar", done: false });
  });
  it("repetir a mesma linha cria duas etapas, cada uma com a sua", () => {
    const steps = buildSteps("Ligar\nLigar", [{ id: "aaaa1111", title: "Ligar", done: true }], id);
    expect(steps.map((s) => s.done)).toEqual([true, false]);
  });
  it("corta em 20 etapas e em 100 letras", () => {
    const lines = Array.from({ length: 25 }, (_, i) => `etapa ${i}`).join("\n");
    expect(buildSteps(lines, [], id)).toHaveLength(20);
    expect(buildSteps("x".repeat(150), [], id)[0]!.title).toHaveLength(100);
  });
  it("volta para texto e mostra o andamento", () => {
    const steps = [{ id: "aaaa1111", title: "A", done: true }, { id: "bbbb2222", title: "B", done: false }];
    expect(stepsText(steps)).toBe("A\nB");
    expect(stepsProgress(steps)).toEqual({ done: 1, total: 2, complete: false });
    expect(stepsProgress([steps[0]!])).toEqual({ done: 1, total: 1, complete: true });
    expect(stepsProgress(undefined)).toEqual({ done: 0, total: 0, complete: false });
  });
  it("gera ids no formato do banco", () => {
    expect(newStepId()).toMatch(/^[a-z0-9]{8}$/);
  });
});
