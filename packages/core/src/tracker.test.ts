import { describe, expect, it } from "vitest";
import { amountIn, daysBetween, trackerProgress, type Tracker } from "./habit";
import { applyOperations, defaultSpace, operationSchema, type Operation, type TodayData } from "./sync";

/** O exemplo do pedido: 156 capítulos em 2027. */
const BOOK: Tracker = { target: 156, unit: "capítulos", start: "2027-01-01", end: "2027-12-31", mode: "each" };

describe("trackerProgress", () => {
  it("antes de começar mostra o ritmo que será preciso", () => {
    expect(trackerProgress(BOOK, 0, 0, "2026-11-30")).toMatchObject({
      status: "upcoming", done: 0, remaining: 156, expected: 0, ahead: 0, perWeek: 3,
    });
  });

  it("compara com um ritmo igual ao longo do período", () => {
    // 2 de julho é o dia 183 de 365: eram esperados 78.
    expect(daysBetween(BOOK.start, "2027-07-02")).toBe(183);
    expect(trackerProgress(BOOK, 80, 0, "2027-07-02")).toMatchObject({ status: "active", expected: 78, ahead: 2 });
    expect(trackerProgress(BOOK, 70, 0, "2027-07-02")).toMatchObject({ ahead: -8, remaining: 86, perWeek: 4 });
  });

  it("no primeiro dia nada está atrasado", () => {
    expect(trackerProgress(BOOK, 0, 0, "2027-01-01")).toMatchObject({ status: "active", expected: 0, ahead: 0 });
  });

  it("na última semana pede o que falta, sem dividir", () => {
    expect(trackerProgress(BOOK, 150, 0, "2027-12-28")).toMatchObject({ remaining: 6, perWeek: 6 });
    expect(trackerProgress(BOOK, 150, 0, "2027-12-31")).toMatchObject({ expected: 156, perWeek: 6 });
  });

  it("cumprida continua cumprida, e depois do fim o período está encerrado", () => {
    expect(trackerProgress(BOOK, 160, 0, "2027-09-01")).toMatchObject({ status: "complete", remaining: 0, done: 160 });
    expect(trackerProgress(BOOK, 156, 0, "2028-02-01").status).toBe("complete");
    expect(trackerProgress(BOOK, 100, 0, "2028-02-01")).toMatchObject({ status: "ended", expected: 156 });
  });

  it("só em conjunto o que as outras pessoas fazem entra na conta", () => {
    expect(trackerProgress(BOOK, 20, 30, "2027-03-01")).toMatchObject({ done: 20, mine: 20 });
    expect(trackerProgress({ ...BOOK, mode: "joint" }, 20, 30, "2027-03-01")).toMatchObject({ done: 50, mine: 20 });
  });

  it("soma só os dias do período", () => {
    expect(amountIn({ "2026-12-31": 4, "2027-01-01": 2, "2027-12-31": 1, "2028-01-01": 9 }, BOOK)).toBe(3);
  });
});

const ID = "00000000-0000-4000-8000-000000000001";
const OP = "00000000-0000-4000-8000-000000000002";
const EMPTY: TodayData = { tasks: [], habits: [] };
const create = (extra: object) => ({
  id: OP, itemId: ID, type: "create", kind: "habit", title: "Ler 1 capítulo", dueAt: null,
  createdAt: "2026-11-30T12:00:00-03:00", ...extra,
});
const check = (day: string, checked: boolean, amount?: number): Operation =>
  ({ id: OP, itemId: ID, type: "setCheck", day, checked, ...(amount ? { amount } : {}) });

describe("operações do rastreador", () => {
  it("aceita a meta e recusa combinações que não fecham", () => {
    expect(operationSchema.safeParse(create({ tracker: BOOK })).success).toBe(true);
    for (const bad of [
      { tracker: { ...BOOK, end: "2026-12-31" } },
      { tracker: { ...BOOK, end: "2031-01-01" } },
      { tracker: { ...BOOK, target: 0 } },
      { tracker: { ...BOOK, target: 1.5 } },
      { tracker: { ...BOOK, mode: "outro" } },
      { tracker: BOOK, timesPerWeek: 3 },
      { tracker: BOOK, habitDays: [1] },
      { tracker: BOOK, kind: "task" },
    ]) {
      expect(operationSchema.safeParse(create(bad)).success, JSON.stringify(bad)).toBe(false);
    }
  });

  it("guarda a quantidade de cada dia e tira quando desmarca", () => {
    const base = applyOperations(EMPTY, [create({ tracker: BOOK }) as Operation]);
    const after = applyOperations(base, [
      check("2027-01-02", true, 2), check("2027-01-03", true, 1), check("2027-01-02", true, 3),
      // Sem quantidade, como numa fila antiga: não muda a que já havia.
      check("2027-01-02", true), check("2027-01-03", false), check("2027-01-04", true),
    ]);
    expect(after.habits[0]!.amounts).toEqual({ "2027-01-02": 3, "2027-01-04": 1 });
    expect(after.habits[0]!.days.sort()).toEqual(["2027-01-02", "2027-01-04"]);
  });

  it("editar troca a meta", () => {
    const base = applyOperations(EMPTY, [create({ tracker: BOOK }) as Operation]);
    const edited = applyOperations(base, [
      { id: OP, itemId: ID, type: "edit", kind: "habit", title: "Ler", tracker: { ...BOOK, unit: "capítulos", target: 200 } },
    ]);
    expect(edited.habits[0]!.tracker?.target).toBe(200);
  });

  it("aplicar a fila não perde os espaços, os avisos nem a escolha de onde nasce", () => {
    const data: TodayData = { ...EMPTY, couple: { partnerName: "Bia" }, family: null, awaitingMissions: 2, defaultShare: "personal" };
    expect(applyOperations(data, [create({}) as Operation])).toMatchObject({
      couple: { partnerName: "Bia" }, family: null, awaitingMissions: 2, defaultShare: "personal",
    });
  });
});

describe("defaultSpace", () => {
  const both: TodayData = { ...EMPTY, couple: { partnerName: null }, family: { otherNames: [] } };

  it("sem escolha: Casal, depois Família, depois só a pessoa", () => {
    expect(defaultSpace(both)).toBe("couple");
    expect(defaultSpace({ ...both, couple: null })).toBe("family");
    expect(defaultSpace({ ...EMPTY, couple: null, family: null })).toBeNull();
  });

  it("respeita a escolha", () => {
    expect(defaultSpace({ ...both, defaultShare: "family" })).toBe("family");
    expect(defaultSpace({ ...both, defaultShare: "personal" })).toBeNull();
  });

  it("quem saiu do espaço escolhido volta para Só você, sem ir para outro grupo", () => {
    expect(defaultSpace({ ...both, family: null, defaultShare: "family" })).toBeNull();
  });
});
