import { describe, expect, it } from "vitest";
import { captionFor, cardText, SHARE_FORMATS } from "./share";

describe("cartões de compartilhar", () => {
  it("resume a semana sem dinheiro nem nomes de pessoas", () => {
    const text = cardText({ kind: "week", tasks: 4, marks: 11, workouts: 0 });
    expect(text.headline).toBe("15");
    expect(text.lines).toEqual(["4 tarefas feitas", "11 marcações de hábitos"]);
  });
  it("singular e treinos só quando houve", () => {
    const text = cardText({ kind: "week", tasks: 1, marks: 1, workouts: 1 });
    expect(text.lines).toEqual(["1 tarefa feita", "1 marcação de hábito", "1 treino"]);
    expect(text.label).toContain("coisas");
  });
  it("sequência em dias ou semanas", () => {
    expect(cardText({ kind: "streak", title: "Correr", count: 1, unit: "dias" }).label).toBe("dia seguido");
    expect(cardText({ kind: "streak", title: "Correr", count: 5, unit: "semanas" }).label).toBe("semanas seguidas");
  });
  it("corta títulos compridos", () => {
    const text = cardText({ kind: "goal", title: "a".repeat(200) });
    expect(text.label.length).toBeLessThanOrEqual(70);
    expect(text.label.endsWith("…")).toBe(true);
  });
  it("a legenda leva o endereço e as etiquetas", () => {
    const caption = captionFor({ kind: "goal", title: "Viajar" }, "https://exemplo.com");
    expect(caption).toContain("Viajar");
    expect(caption).toContain("https://exemplo.com");
    expect(caption).toContain("#aurevo");
  });
  it("tem os três formatos", () => {
    expect(Object.keys(SHARE_FORMATS)).toEqual(["feed", "story", "wide"]);
  });
});
