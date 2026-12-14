import { describe, expect, it } from "vitest";
import { exerciseGuide, exerciseSummary, SUMMARY_IDS } from "./exercise-info";
import { familyOf, FAMILIES, variationsOf, VARIATION_ROWS } from "./exercise-variations";
import {
  CATALOG,
  changeSheet,
  entrySummary,
  findExercises,
  formatLoad,
  formatSeconds,
  MODALITIES,
  MUSCLES,
  parseLoad,
  SHEET_LIMITS,
  sheetEntrySchema,
  type SheetEntry,
} from "./workout";

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const entry = (n: number, more: Partial<SheetEntry> = {}): SheetEntry => ({
  id: id(n),
  exercise: "supino-reto",
  name: "Supino reto com barra",
  muscle: "chest",
  sets: 4,
  reps: 10,
  rest_s: 90,
  ...more,
});

describe("catálogo de exercícios", () => {
  it("não repete id nem nome, e só usa músculos e modalidades que existem", () => {
    expect(new Set(CATALOG.map((e) => e.id)).size).toBe(CATALOG.length);
    expect(new Set(CATALOG.map((e) => e.name)).size).toBe(CATALOG.length);
    for (const exercise of CATALOG) {
      expect(exercise.id.length).toBeLessThanOrEqual(60);
      expect(exercise.name.length).toBeLessThanOrEqual(SHEET_LIMITS.name);
      expect(exercise.muscles.every((m) => m in MUSCLES)).toBe(true);
      expect(exercise.modalities.every((m) => m in MODALITIES)).toBe(true);
    }
  });

  it("tem exercícios em cada grupo muscular e em cada modalidade pedida", () => {
    for (const muscle of Object.keys(MUSCLES)) {
      expect(findExercises(CATALOG, { muscle: muscle as keyof typeof MUSCLES }).length).toBeGreaterThan(0);
    }
    for (const modality of Object.keys(MODALITIES)) {
      expect(findExercises(CATALOG, { modality: modality as keyof typeof MODALITIES }).length).toBeGreaterThan(0);
    }
  });

  it("todo exercício do catálogo tem um resumo, e todo resumo é de um exercício do catálogo", () => {
    const ids = new Set(CATALOG.map((e) => e.id));
    expect(CATALOG.filter((e) => !exerciseSummary(e.id)).map((e) => e.id)).toEqual([]);
    expect(SUMMARY_IDS.filter((id) => !ids.has(id))).toEqual([]);
    for (const id of SUMMARY_IDS) expect(exerciseSummary(id)!.length).toBeLessThanOrEqual(180);
  });

  it("tem bastante exercício de academia, kettlebell e cross", () => {
    const count = (modality: keyof typeof MODALITIES) => findExercises(CATALOG, { modality }).length;
    expect(count("gym")).toBeGreaterThanOrEqual(60);
    expect(count("kettlebell")).toBeGreaterThanOrEqual(20);
    expect(count("cross")).toBeGreaterThanOrEqual(30);
  });
});

describe("busca de exercícios", () => {
  const names = (...args: Parameters<typeof findExercises>) => findExercises(...args).map((e) => e.name);

  it("ignora acento e maiúscula e aceita as palavras em qualquer ordem", () => {
    // Há variações na polia (unilateral, francês): a busca acha todas, e a base está entre elas.
    expect(names(CATALOG, { text: "TRICEPS polia" })).toEqual(
      expect.arrayContaining(["Tríceps na polia", "Tríceps unilateral na polia", "Tríceps francês na polia"]),
    );
    expect(names(CATALOG, { text: "barra supino" })).toContain("Supino reto com barra");
    expect(names(CATALOG, { text: "supino reto barra" })).toEqual(["Supino reto com barra"]);
    expect(names(CATALOG, { text: "xyz" })).toEqual([]);
  });

  it("combina os filtros e mostra primeiro quem tem o músculo como principal", () => {
    const biceps = findExercises(CATALOG, { muscle: "biceps", modality: "gym" });
    const first = biceps.findIndex((e) => e.muscles[0] !== "biceps");
    expect(first).toBeGreaterThan(0);
    expect(biceps.slice(first).every((e) => e.muscles[0] !== "biceps")).toBe(true);
    const shoulders = names(CATALOG, { modality: "kettlebell", muscle: "shoulders" });
    expect(shoulders).toContain("Desenvolvimento com kettlebell");
    // Quem tem o ombro como músculo principal vem antes de quem só o usa de apoio.
    expect(shoulders.indexOf("Desenvolvimento com kettlebell")).toBeLessThan(shoulders.indexOf("Halo com kettlebell") + 1);
  });
});

describe("ficha", () => {
  it("pede repetições ou tempo, nunca os dois nem nenhum, e respeita os limites", () => {
    const ok = (value: unknown) => sheetEntrySchema.safeParse(value).success;
    expect(ok(entry(1))).toBe(true);
    expect(ok(entry(1, { reps: undefined, seconds: 45 }))).toBe(true);
    expect(ok(entry(1, { seconds: 45 }))).toBe(false);
    expect(ok(entry(1, { reps: undefined }))).toBe(false);
    expect(ok(entry(1, { sets: 21 }))).toBe(false);
    expect(ok(entry(1, { rest_s: 901 }))).toBe(false);
    expect(ok(entry(1, { load_g: 1.5 }))).toBe(false);
    expect(ok({ ...entry(1), extra: 1 })).toBe(false);
  });

  const sheet = [entry(1), entry(2), entry(3)];
  const order = (result: ReturnType<typeof changeSheet>) =>
    "entries" in result ? result.entries.map((e) => Number(e.id.slice(-2))) : result.error;

  it("acrescenta uma vez só, mesmo se o envio se repetir, e tem limite", () => {
    expect(order(changeSheet(sheet, { type: "add", entry: entry(4) }))).toEqual([1, 2, 3, 4]);
    expect(order(changeSheet(sheet, { type: "add", entry: entry(2) }))).toEqual([1, 2, 3]);
    const full = Array.from({ length: SHEET_LIMITS.entries }, (_, i) => entry(i + 1));
    expect(order(changeSheet(full, { type: "add", entry: entry(99) }))).toBe("full");
  });

  it("move para uma posição sem sair das pontas, e reenviar não anda de novo", () => {
    const moved = changeSheet(sheet, { type: "move", id: id(3), to: 1 });
    expect(order(moved)).toEqual([1, 3, 2]);
    if ("entries" in moved) {
      expect(order(changeSheet(moved.entries, { type: "move", id: id(3), to: 1 }))).toEqual([1, 3, 2]);
    }
    expect(order(changeSheet(sheet, { type: "move", id: id(1), to: -5 }))).toEqual([1, 2, 3]);
    expect(order(changeSheet(sheet, { type: "move", id: id(1), to: 99 }))).toEqual([2, 3, 1]);
  });

  it("edita e tira; mexer no que já saiu avisa, e tirar de novo não é erro", () => {
    const edited = changeSheet(sheet, { type: "edit", entry: entry(2, { sets: 5 }) });
    expect("entries" in edited && edited.entries[1]!.sets).toBe(5);
    expect(order(changeSheet(sheet, { type: "remove", id: id(2) }))).toEqual([1, 3]);
    expect(order(changeSheet(sheet, { type: "remove", id: id(9) }))).toEqual([1, 2, 3]);
    expect(order(changeSheet(sheet, { type: "edit", entry: entry(9) }))).toBe("missing");
    expect(order(changeSheet(sheet, { type: "move", id: id(9), to: 0 }))).toBe("missing");
  });

  it("escreve tempo, carga e resumo do jeito que a pessoa lê", () => {
    expect([45, 60, 90, 600].map(formatSeconds)).toEqual(["45 s", "1 min", "1 min 30 s", "10 min"]);
    expect(formatLoad(22500)).toBe("22,5 kg");
    expect(entrySummary(entry(1, { load_g: 22500 }))).toBe("4 × 10 · 22,5 kg · descanso 1 min 30 s");
    expect(entrySummary(entry(1, { reps: undefined, seconds: 30, sets: 3, rest_s: 0 }))).toBe("3 × 30 s");
  });

  it("lê a carga digitada", () => {
    expect(parseLoad("22,5")).toBe(22500);
    expect(parseLoad("22.5 kg")).toBe(22500);
    expect(parseLoad(" 100 ")).toBe(100000);
    expect(parseLoad("")).toBeUndefined();
    expect(parseLoad("vinte")).toBeNull();
    expect(parseLoad("-5")).toBeNull();
    expect(parseLoad("2000")).toBeNull();
  });
});

describe("guia do exercício", () => {
  it("o do catálogo vem do resumo e não aceita texto de fora", () => {
    expect(exerciseGuide("prancha", "outro texto").howTo).toBe(exerciseSummary("prancha"));
  });

  it("o exercício da pessoa usa a descrição dela, sem espaços sobrando", () => {
    expect(exerciseGuide("id-proprio", "  Segure firme.  ").howTo).toBe("Segure firme.");
    expect(exerciseGuide("id-proprio", "   ").howTo).toBeNull();
    expect(exerciseGuide("id-proprio").howTo).toBeNull();
  });

  it("deixa o espaço de mídia vazio por enquanto", () => {
    expect(exerciseGuide("prancha").media).toBeNull();
  });
});

describe("variações de exercícios", () => {
  it("toda variação está no catálogo, com texto de como fazer", () => {
    for (const [id, , , , howTo] of VARIATION_ROWS) {
      expect(CATALOG.some((e) => e.id === id), id).toBe(true);
      expect(howTo.length, id).toBeGreaterThan(20);
    }
  });

  it("os ids do catálogo são únicos", () => {
    const ids = CATALOG.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("cada família tem a base e ao menos uma variação, só com exercícios do catálogo, sem repetir entre famílias", () => {
    const known = new Set(CATALOG.map((e) => e.id));
    const seen = new Map<string, string>();
    for (const [key, { members }] of Object.entries(FAMILIES)) {
      expect(members.length, key).toBeGreaterThanOrEqual(2);
      for (const id of members) {
        expect(known.has(id), `${key}/${id}`).toBe(true);
        expect(seen.get(id), `${id} em ${key} e em ${seen.get(id)}`).toBeUndefined();
        seen.set(id, key);
      }
    }
  });

  it("as variações pedidas existem e se achem pela busca", () => {
    const names = (text: string) => findExercises(CATALOG, { text }).map((e) => e.name);
    expect(names("abdução polia")).toContain("Abdução de quadril na polia");
    expect(names("desenvolvimento sentado")).toContain("Desenvolvimento sentado com barra");
    expect(names("desenvolvimento em pé")).toContain("Desenvolvimento em pé com halteres");
  });

  it("de um exercício, vêm os outros da família e nunca ele mesmo", () => {
    expect(variationsOf("desenvolvimento")).toEqual(expect.arrayContaining(["desenvolvimento-em-pe", "arnold"]));
    expect(variationsOf("desenvolvimento")).not.toContain("desenvolvimento");
    expect(familyOf("abducao-polia")).toEqual({ key: "abducao", label: "Abdução de quadril" });
    expect(variationsOf("prancha-hollow-inexistente")).toEqual([]);
    expect(familyOf("corrida")).toBeNull();
  });

  it("o catálogo cresceu e cada exercício continua com resumo curto", () => {
    expect(CATALOG.length).toBeGreaterThan(220);
    expect(CATALOG.filter((e) => !exerciseSummary(e.id)).map((e) => e.id)).toEqual([]);
    for (const id of SUMMARY_IDS) expect(exerciseSummary(id)!.length, id).toBeLessThanOrEqual(180);
  });
});
