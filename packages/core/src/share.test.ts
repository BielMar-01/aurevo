import { describe, expect, it } from "vitest";
import { captionFor, cardText, SHARE_FORMATS, SOCIAL_TARGETS } from "./share";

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
  it("o dia só lista o que aconteceu", () => {
    const text = cardText({ kind: "day", tasks: 3, marks: 0, workouts: 1 });
    expect(text.headline).toBe("4");
    expect(text.lines).toEqual(["3 tarefas feitas", "1 treino"]);
    expect(cardText({ kind: "day", tasks: 0, marks: 1, workouts: 0 }).label).toBe("coisa feita hoje");
    expect(captionFor({ kind: "day", tasks: 2, marks: 1, workouts: 0 }, "https://x.co")).toContain("Meu dia: 2 tarefas feitas, 1 hábito marcado");
  });
  it("treino feito, com minutos e séries", () => {
    const text = cardText({ kind: "workout", name: "Treino A", minutes: 52, sets: 14 });
    expect(text.headline).toBe("52");
    expect(text.lines).toEqual(["Treino A", "14 séries feitas"]);
    expect(captionFor({ kind: "workout", name: "Treino A", minutes: 1, sets: 0 }, "https://x.co")).toContain("1 minuto");
  });
  it("os endereços das redes levam o texto codificado", () => {
    const x = SOCIAL_TARGETS.find((t) => t.key === "x")!;
    expect(x.href("oi & tchau", "https://a.co")).toBe("https://twitter.com/intent/tweet?text=oi%20%26%20tchau");
    expect(SOCIAL_TARGETS.map((t) => t.key)).toEqual(["x", "linkedin", "facebook", "whatsapp", "telegram"]);
  });
  it("tem os três formatos", () => {
    expect(Object.keys(SHARE_FORMATS)).toEqual(["feed", "story", "wide"]);
  });
});
