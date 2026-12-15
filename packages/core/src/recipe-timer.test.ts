import { describe, expect, it } from "vitest";
import {
  MAX_RECIPE_TIMERS,
  findDurations,
  formatDuration,
  markRecipeRung,
  readRecipeTimers,
  recipeTimerId,
  recipeTimerLeft,
  recipeTimersDue,
  startRecipeTimer,
  stopRecipeTimer,
  timerClock,
} from "./recipe-timer";

const secs = (text: string) => findDurations(text).map((d) => d.seconds);

describe("tempos no texto do passo (RN-211)", () => {
  it("minutos, em várias formas de escrever", () => {
    expect(secs("Asse por 30 minutos.")).toEqual([1800]);
    expect(secs("Deixe 10 min em fogo baixo")).toEqual([600]);
    expect(secs("cozinhe 15min")).toEqual([900]);
    expect(secs("espere 1 minuto")).toEqual([60]);
    expect(secs("espere um minuto")).toEqual([60]);
  });

  it("horas, horas e minutos, e meia hora", () => {
    expect(secs("Leve ao forno por 2 horas")).toEqual([7200]);
    expect(secs("1h30 no forno")).toEqual([5400]);
    expect(secs("1h30min no forno")).toEqual([5400]);
    expect(secs("1 hora e 30 minutos")).toEqual([5400]);
    expect(secs("1 hora e meia")).toEqual([5400]);
    expect(secs("uma hora e meia")).toEqual([5400]);
    expect(secs("uma hora")).toEqual([3600]);
    expect(secs("meia hora")).toEqual([1800]);
    expect(secs("1,5 hora")).toEqual([5400]);
    expect(secs("2h")).toEqual([7200]);
  });

  it("segundos", () => {
    expect(secs("mexa por 45 segundos")).toEqual([45]);
    expect(secs("dore 30 s de cada lado")).toEqual([30]);
  });

  it("intervalo: vale o primeiro número, para olhar no tempo mínimo", () => {
    expect(secs("Asse de 40 a 45 minutos")).toEqual([2400]);
    expect(secs("Asse de 40 a 45 minutos")).toHaveLength(1);
  });

  it("vários tempos no mesmo passo, na ordem, sem repetir", () => {
    expect(secs("Asse 30 minutos tampado, mais 10 minutos sem tampa, e deixe 30 minutos esfriar")).toEqual([1800, 600]);
  });

  it("não confunde o que não é tempo", () => {
    expect(secs("2 colheres de sopa e 500 g de farinha")).toEqual([]);
    expect(secs("Forno a 180 graus, 3 ovos, 1 xícara de açúcar")).toEqual([]);
    expect(secs("uma hora depois da compra, 2 sopas")).toEqual([3600]);
    expect(secs("")).toEqual([]);
  });

  it("ignora o que é curto ou longo demais", () => {
    expect(secs("espere 2 segundos")).toEqual([]);
    expect(secs("espere 25 horas")).toEqual([]);
    expect(secs("espere 24 horas")).toEqual([86400]);
  });

  it("no máximo 4 sugestões por passo", () => {
    expect(secs("1 min, 2 min, 3 min, 4 min, 5 min, 6 min")).toEqual([60, 120, 180, 240]);
  });

  it("mostra o tempo de forma legível", () => {
    expect(formatDuration(1800)).toBe("30 min");
    expect(formatDuration(3600)).toBe("1 h");
    expect(formatDuration(5400)).toBe("1 h 30 min");
    expect(formatDuration(45)).toBe("45 s");
    expect(formatDuration(90)).toBe("1 min 30 s");
    expect(findDurations("1h30")[0]!.label).toBe("1 h 30 min");
  });
});

describe("cronômetros em andamento", () => {
  const NOW = Date.parse("2026-12-15T12:00:00Z");
  const id = recipeTimerId("lista", "passo1", 600);

  it("começa e conta o que falta", () => {
    const [timer] = startRecipeTimer([], { id, title: "Bolo · Massa", seconds: 600 }, NOW);
    expect(timer).toMatchObject({ id, seconds: 600, rung: false, endsAt: NOW + 600_000 });
    expect(recipeTimerLeft(timer!, NOW)).toBe(600);
    expect(recipeTimerLeft(timer!, NOW + 61_500)).toBe(539);
    expect(recipeTimerLeft(timer!, NOW + 999_000)).toBe(0);
  });

  it("tocar de novo no mesmo reinicia, sem duplicar", () => {
    const first = startRecipeTimer([], { id, title: "Bolo", seconds: 600 }, NOW);
    const again = startRecipeTimer(first, { id, title: "Bolo", seconds: 600 }, NOW + 120_000);
    expect(again).toHaveLength(1);
    expect(again[0]!.endsAt).toBe(NOW + 120_000 + 600_000);
  });

  it("só toca uma vez quando acaba, e dispensar tira da lista", () => {
    const started = startRecipeTimer([], { id, title: "Bolo", seconds: 600 }, NOW);
    expect(recipeTimersDue(started, NOW + 599_000)).toHaveLength(0);
    const due = recipeTimersDue(started, NOW + 600_000);
    expect(due).toHaveLength(1);
    const rung = markRecipeRung(started, due.map((t) => t.id));
    expect(recipeTimersDue(rung, NOW + 700_000)).toHaveLength(0);
    expect(rung[0]!.rung).toBe(true);
    expect(stopRecipeTimer(rung, id)).toEqual([]);
  });

  it("vários ao mesmo tempo, até o limite: o mais antigo sai", () => {
    let timers = startRecipeTimer([], { id: "t0", title: "0", seconds: 60 }, NOW);
    for (let n = 1; n <= MAX_RECIPE_TIMERS; n++) timers = startRecipeTimer(timers, { id: `t${n}`, title: `${n}`, seconds: 60 }, NOW);
    expect(timers).toHaveLength(MAX_RECIPE_TIMERS);
    expect(timers.some((t) => t.id === "t0")).toBe(false);
    expect(timers.at(-1)!.id).toBe(`t${MAX_RECIPE_TIMERS}`);
  });

  it("tempo fora do limite não começa", () => {
    expect(startRecipeTimer([], { id: "x", title: "x", seconds: 1 }, NOW)).toEqual([]);
    expect(startRecipeTimer([], { id: "x", title: "x", seconds: 90_000 }, NOW)).toEqual([]);
  });

  it("o relógio mostra minutos e segundos, e horas quando passa de 1", () => {
    expect(timerClock(65)).toBe("01:05");
    expect(timerClock(3725)).toBe("1:02:05");
    expect(timerClock(0)).toBe("00:00");
  });

  it("lê o que está guardado e descarta lixo", () => {
    const good = startRecipeTimer([], { id, title: "Bolo", seconds: 600 }, NOW);
    expect(readRecipeTimers(JSON.stringify(good))).toEqual(good);
    for (const raw of [null, "", "nao json", "{}", '"x"', JSON.stringify([{ id: 1 }]), JSON.stringify([null])]) {
      expect(readRecipeTimers(raw)).toEqual([]);
    }
    expect(readRecipeTimers(JSON.stringify([...good, { id: "ruim" }]))).toEqual(good);
  });
});
