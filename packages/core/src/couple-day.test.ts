import { describe, expect, it } from "vitest";
import { applyOperations, operationSchema, type Operation, type TodayData } from "./sync";
import { answerOn, cleanAnswer, COUPLE_PARTS, COUPLE_TASKS, coupleDayDone, coupleDayOf, coupleHistory, coupleStreak, groupCoupleAnswers, marksOn, MAX_COUPLE_ANSWER, PHRASES, QUESTIONS } from "./couple-day";

const SPACE = "00000000-0000-4000-8000-0000000000aa";
const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

describe("dia do casal", () => {
  it("os dois veem o mesmo conteúdo no mesmo dia", () => {
    expect(coupleDayOf(SPACE, "2026-12-07")).toEqual(coupleDayOf(SPACE, "2026-12-07"));
  });

  it("cada dia é diferente: nada repete ao longo de uma volta inteira da lista", () => {
    const days = Array.from({ length: PHRASES.length }, (_, n) => coupleDayOf(SPACE, addDays("2026-12-01", n)));
    for (const part of COUPLE_PARTS) {
      expect(new Set(days.map((day) => day[part])).size, part).toBe(PHRASES.length);
    }
  });

  it("dias seguidos sempre mudam as três partes", () => {
    for (let n = 0; n < 200; n++) {
      const a = coupleDayOf(SPACE, addDays("2026-12-01", n));
      const b = coupleDayOf(SPACE, addDays("2026-12-01", n + 1));
      for (const part of COUPLE_PARTS) expect(a[part]).not.toBe(b[part]);
    }
  });

  it("as listas têm o mesmo tamanho (a volta não repete uma parte antes da outra) e sem textos repetidos", () => {
    expect(QUESTIONS.length).toBe(PHRASES.length);
    expect(COUPLE_TASKS.length).toBe(PHRASES.length);
    for (const pool of [PHRASES, QUESTIONS, COUPLE_TASKS]) expect(new Set(pool).size).toBe(pool.length);
  });

  it("casais diferentes começam de pontos diferentes", () => {
    const other = "00000000-0000-4000-8000-0000000000bb";
    const same = ["2026-12-07", "2026-12-08", "2026-12-09"].every(
      (day) => coupleDayOf(SPACE, day).phrase === coupleDayOf(other, day).phrase,
    );
    expect(same).toBe(false);
  });

  it("lista as partes marcadas no dia", () => {
    const marks = [
      { day: "2026-12-07", part: "task" as const },
      { day: "2026-12-07", part: "phrase" as const },
      { day: "2026-12-06", part: "question" as const },
    ];
    expect(marksOn(marks, "2026-12-07")).toEqual(["phrase", "task"]);
    expect(marksOn(marks, "2026-12-08")).toEqual([]);
  });
});

describe("dia do casal na fila sem internet", () => {
  const op = (n: number, rest: Record<string, unknown>) =>
    ({ id: `00000000-0000-4000-8000-0000000010${n}0`, itemId: SPACE, ...rest }) as Operation;
  const data: TodayData = {
    tasks: [],
    habits: [],
    couple: { partnerName: "Bia" },
    coupleDay: { spaceId: SPACE, mine: [], partner: [{ day: "2026-12-07", part: "task" }] },
  };

  it("cada pessoa marca e desmarca o que é seu, sem mexer no da outra", () => {
    const marked = applyOperations(data, [
      op(1, { type: "setCoupleDay", day: "2026-12-07", part: "phrase", done: true }),
      op(2, { type: "setCoupleDay", day: "2026-12-07", part: "phrase", done: true }),
    ]);
    expect(marked.coupleDay!.mine).toEqual([{ day: "2026-12-07", part: "phrase" }]);
    expect(marked.coupleDay!.partner).toEqual(data.coupleDay!.partner);
    const cleared = applyOperations(marked, [op(3, { type: "setCoupleDay", day: "2026-12-07", part: "phrase", done: false })]);
    expect(cleared.coupleDay!.mine).toEqual([]);
  });

  it("sem espaço de Casal, a operação não cria nada", () => {
    const solo: TodayData = { tasks: [], habits: [], couple: null };
    expect(applyOperations(solo, [op(1, { type: "setCoupleDay", day: "2026-12-07", part: "task", done: true })])).not.toHaveProperty("coupleDay");
  });

  it("recusa parte desconhecida", () => {
    expect(operationSchema.safeParse(op(1, { type: "setCoupleDay", day: "2026-12-07", part: "beijo", done: true })).success).toBe(false);
    expect(operationSchema.safeParse(op(1, { type: "setCoupleDay", day: "2026-12-07", part: "question", done: true })).success).toBe(true);
  });
});

describe("dia do casal: preenchido e histórico", () => {
  const all = COUPLE_PARTS.map((part) => ({ day: "2026-12-07", part }));

  it("só some quando a pessoa marcou as três partes do dia", () => {
    expect(coupleDayDone(all, "2026-12-07")).toBe(true);
    expect(coupleDayDone(all.slice(0, 2), "2026-12-07")).toBe(false);
    expect(coupleDayDone(all, "2026-12-08")).toBe(false);
  });

  it("o histórico guarda os dias, o texto de cada um e quem marcou", () => {
    const rows = [
      { userId: "a", day: "2026-12-06", part: "phrase" as const },
      { userId: "a", day: "2026-12-07", part: "task" as const },
      { userId: "b", day: "2026-12-07", part: "phrase" as const },
    ];
    const history = coupleHistory(SPACE, rows);
    expect(history.map((entry) => entry.day)).toEqual(["2026-12-07", "2026-12-06"]);
    expect(history[0]!.content).toEqual(coupleDayOf(SPACE, "2026-12-07"));
    expect(history[0]!.marks).toEqual([
      { userId: "a", parts: ["task"] },
      { userId: "b", parts: ["phrase"] },
    ]);
  });
});

describe("ofensiva do casal (RN-206)", () => {
  const both = (day: string) =>
    ["a", "b"].flatMap((userId) => COUPLE_PARTS.map((part) => ({ userId, day, part })));
  const only = (userId: string, day: string, count = 3) =>
    COUPLE_PARTS.slice(0, count).map((part) => ({ userId, day, part }));

  it("conta os dias seguidos em que os dois fizeram as três partes", () => {
    const rows = [...both("2026-12-13"), ...both("2026-12-14"), ...both("2026-12-15")];
    expect(coupleStreak(rows, ["a", "b"], "2026-12-15")).toEqual({ current: 3, best: 3 });
  });

  it("um dia só de um dos dois, ou incompleto, não conta", () => {
    const rows = [...both("2026-12-13"), ...only("a", "2026-12-14"), ...both("2026-12-15")];
    expect(coupleStreak(rows, ["a", "b"], "2026-12-15")).toEqual({ current: 1, best: 1 });
    const partial = [...both("2026-12-14"), ...only("a", "2026-12-15"), ...only("b", "2026-12-15", 2)];
    expect(coupleStreak(partial, ["a", "b"], "2026-12-15")).toEqual({ current: 1, best: 1 });
  });

  it("hoje ainda aberto não quebra a sequência; um dia inteiro sem fechar zera", () => {
    const rows = [...both("2026-12-13"), ...both("2026-12-14")];
    expect(coupleStreak(rows, ["a", "b"], "2026-12-15").current).toBe(2);
    expect(coupleStreak(rows, ["a", "b"], "2026-12-16").current).toBe(0);
    expect(coupleStreak(rows, ["a", "b"], "2026-12-16").best).toBe(2);
  });

  it("o recorde guarda a maior sequência, mesmo depois de quebrada", () => {
    const rows = [...both("2026-12-01"), ...both("2026-12-02"), ...both("2026-12-03"), ...both("2026-12-10")];
    expect(coupleStreak(rows, ["a", "b"], "2026-12-10")).toEqual({ current: 1, best: 3 });
  });

  it("enquanto a outra pessoa não entrou, vale só a ofensiva de quem está; quem saiu não conta", () => {
    expect(coupleStreak([...only("a", "2026-12-14"), ...only("a", "2026-12-15")], ["a"], "2026-12-15").current).toBe(2);
    // "b" saiu: as marcas dele não entram, e "a" sozinho fecha o dia.
    expect(coupleStreak([...both("2026-12-15")], ["a"], "2026-12-15").current).toBe(1);
  });

  it("sem ninguém no casal ou sem marcas, é zero; dias do futuro são ignorados", () => {
    expect(coupleStreak([], ["a", "b"], "2026-12-15")).toEqual({ current: 0, best: 0 });
    expect(coupleStreak(both("2026-12-15"), [], "2026-12-15")).toEqual({ current: 0, best: 0 });
    expect(coupleStreak(both("2026-12-20"), ["a", "b"], "2026-12-15")).toEqual({ current: 0, best: 0 });
  });
});

describe("respostas escritas do Dia do casal (RN-213)", () => {
  const SPACE_ID = "00000000-0000-4000-8000-0000000000aa";
  const base: TodayData = { tasks: [], habits: [], coupleDay: { spaceId: SPACE_ID, mine: [], partner: [], answers: [] } };
  const op = (n: number, rest: Record<string, unknown>) =>
    ({ id: `00000000-0000-4000-8000-0000000007${n}0`, itemId: SPACE_ID, type: "setCoupleAnswer", ...rest }) as Operation;

  it("limpa a resposta: tira os espaços das pontas, corta em 500 e vazio vira nada", () => {
    expect(cleanAnswer("  oi  ")).toBe("oi");
    expect(cleanAnswer("   ")).toBeNull();
    expect(cleanAnswer(null)).toBeNull();
    expect(cleanAnswer("x".repeat(600))).toHaveLength(MAX_COUPLE_ANSWER);
  });

  it("escrever a própria resposta aparece na hora, sem inventar a do outro", () => {
    const result = applyOperations(base, [op(1, { day: "2026-12-15", answer: "A caminhada." })]);
    expect(answerOn(result.coupleDay!.answers, "2026-12-15")).toEqual({ day: "2026-12-15", mine: "A caminhada.", partner: null });
  });

  it("trocar a resposta mantém a do outro que já tinha chegado", () => {
    const data: TodayData = { ...base, coupleDay: { ...base.coupleDay!, answers: [{ day: "2026-12-15", mine: "antiga", partner: "da Bia" }] } };
    const result = applyOperations(data, [op(1, { day: "2026-12-15", answer: "nova" })]);
    expect(answerOn(result.coupleDay!.answers, "2026-12-15")).toEqual({ day: "2026-12-15", mine: "nova", partner: "da Bia" });
  });

  it("apagar a própria esconde a do outro, como no banco", () => {
    const data: TodayData = { ...base, coupleDay: { ...base.coupleDay!, answers: [{ day: "2026-12-15", mine: "a", partner: "da Bia" }] } };
    for (const answer of [null, "", "   "]) {
      expect(applyOperations(data, [op(1, { day: "2026-12-15", answer })]).coupleDay!.answers).toEqual([]);
    }
  });

  it("reenviar a mesma operação dá o mesmo resultado, e os outros dias ficam como estavam", () => {
    const data: TodayData = { ...base, coupleDay: { ...base.coupleDay!, answers: [{ day: "2026-12-14", mine: "ontem", partner: null }] } };
    const once = applyOperations(data, [op(1, { day: "2026-12-15", answer: "hoje" })]);
    const twice = applyOperations(data, [op(1, { day: "2026-12-15", answer: "hoje" }), op(1, { day: "2026-12-15", answer: "hoje" })]);
    expect(twice.coupleDay!.answers).toEqual(once.coupleDay!.answers);
    expect(once.coupleDay!.answers).toHaveLength(2);
  });

  it("só vale no espaço que a tela mostra, e sem Casal não faz nada", () => {
    const wrong = applyOperations(base, [{ ...op(1, { day: "2026-12-15", answer: "x" }), itemId: "00000000-0000-4000-8000-0000000000bb" }]);
    expect(wrong.coupleDay!.answers).toEqual([]);
    expect(applyOperations({ tasks: [], habits: [] }, [op(1, { day: "2026-12-15", answer: "x" })]).coupleDay).toBeUndefined();
  });

  it("a operação confere o formato", () => {
    expect(operationSchema.safeParse(op(1, { day: "2026-12-15", answer: "ok" })).success).toBe(true);
    expect(operationSchema.safeParse(op(1, { day: "2026-12-15", answer: null })).success).toBe(true);
    expect(operationSchema.safeParse(op(1, { day: "2026-12-15", answer: "x".repeat(501) })).success).toBe(false);
    expect(operationSchema.safeParse(op(1, { day: "15/12", answer: "x" })).success).toBe(false);
    expect(operationSchema.safeParse(op(1, { day: "2026-12-15" })).success).toBe(false);
  });
});

describe("juntar as respostas do banco (RN-213)", () => {
  it("separa o que é meu e o que é do outro em cada dia, em ordem de data", () => {
    const rows = [
      { user_id: "b", day: "2026-12-15", answer: "da Bia" },
      { user_id: "a", day: "2026-12-14", answer: "minha de ontem" },
      { user_id: "a", day: "2026-12-15", answer: "minha de hoje" },
    ];
    expect(groupCoupleAnswers(rows, "a")).toEqual([
      { day: "2026-12-14", mine: "minha de ontem", partner: null },
      { day: "2026-12-15", mine: "minha de hoje", partner: "da Bia" },
    ]);
    expect(groupCoupleAnswers([], "a")).toEqual([]);
  });
});
