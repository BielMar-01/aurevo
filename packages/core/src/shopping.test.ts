import { describe, expect, it } from "vitest";
import {
  ART_KEYS,
  HABIT_ARTS,
  HABIT_CATEGORIES,
  SHOPPING_ARTS,
  SHOPPING_CATEGORIES,
  suggestArt,
  suggestShoppingArt,
} from "./art";
import { dueAtFromDay, snoozeOptions, timeInSaoPaulo, timeLabel } from "./day";
import {
  allListsSummary,
  groupAllLists,
  parseQuantity,
  sumProducts,
  rememberBought,
  suggestPurchases,
  summarizeBought,
  type Purchase,
} from "./shopping";
import {
  applyOperations,
  operationSchema,
  visibleTasks,
  type ListItem,
  type Operation,
  type Task,
  type TodayData,
} from "./sync";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const AT = "2026-11-10T15:00:00.000Z";
const EMPTY: TodayData = { tasks: [], habits: [] };
const create = (n: number, extra: object = {}) =>
  ({
    id: id(100 + n), itemId: id(n), type: "create", kind: "task", title: `T${n}`,
    dueAt: dueAtFromDay("2026-11-10"), createdAt: AT, ...extra,
  }) as Operation;
const op = (n: number, extra: object) => ({ id: id(500 + n), itemId: id(n), ...extra }) as Operation;
const valid = (operation: object) => operationSchema.safeParse(operation).success;

describe("horário da tarefa", () => {
  it("o prazo fica no horário escolhido, no fuso de São Paulo", () => {
    expect(dueAtFromDay("2026-11-10", "15:00")).toBe("2026-11-10T15:00:00-03:00");
    expect(dueAtFromDay("2026-11-10")).toBe("2026-11-10T12:00:00-03:00");
    expect(timeInSaoPaulo("2026-11-10T18:30:00.000Z")).toBe("15:30");
    expect(timeLabel("15:00")).toBe("15h");
    expect(timeLabel("09:05")).toBe("9h05");
  });

  it("só tarefa com data aceita horário, e o prazo tem de estar nele", () => {
    const at = dueAtFromDay("2026-11-10", "15:00");
    expect(valid(create(1, { time: "15:00", dueAt: at }))).toBe(true);
    expect(valid(create(1, { time: "15:00" }))).toBe(false);
    expect(valid(create(1, { time: "15:00", dueAt: null }))).toBe(false);
    expect(valid(create(1, { time: "25:00", dueAt: at }))).toBe(false);
    expect(valid(create(1, { kind: "habit", time: "15:00", dueAt: at }))).toBe(false);
  });

  it("a próxima repetição mantém o horário; editar sem ele o tira", () => {
    const timed = create(1, { time: "15:00", dueAt: dueAtFromDay("2026-11-10", "15:00"), repeat: "daily" });
    const next = applyOperations(EMPTY, [
      timed,
      op(1, { type: "setDone", doneAt: AT, nextId: id(2) }),
    ]).tasks[1]!;
    expect([next.time, next.dueAt]).toEqual(["15:00", "2026-11-11T15:00:00-03:00"]);
    const [edited] = applyOperations(EMPTY, [
      timed,
      op(1, { type: "edit", kind: "task", title: "Sem hora", dueAt: dueAtFromDay("2026-11-10") }),
    ]).tasks;
    expect(edited!.time).toBeNull();
  });

  it("no mesmo dia, as com horário vêm primeiro e em ordem", () => {
    const task = (n: number, day: string | null, time?: string) =>
      ({ id: id(n), title: `T${n}`, time, dueAt: day && dueAtFromDay(day, time), doneAt: null, createdAt: AT }) as Task;
    const order = visibleTasks(
      [task(1, "2026-11-10"), task(2, "2026-11-10", "18:00"), task(3, null), task(4, "2026-11-10", "08:00"), task(5, "2026-11-09")],
      "2026-11-10",
    ).map((t) => t.title);
    expect(order).toEqual(["T5", "T4", "T2", "T1", "T3"]);
  });
});

describe("adiar", () => {
  it("oferece amanhã e a próxima segunda", () => {
    expect(snoozeOptions("2026-11-10")).toEqual([
      { label: "Amanhã", day: "2026-11-11" },
      { label: "Próxima semana", day: "2026-11-16" },
    ]);
    // Numa segunda, é a da semana seguinte.
    expect(snoozeOptions("2026-11-09")[1]!.day).toBe("2026-11-16");
    expect(snoozeOptions("2026-11-15")).toEqual([{ label: "Amanhã", day: "2026-11-16" }]);
  });

  it("muda o dia e mantém horário e repetição", () => {
    const [task] = applyOperations(EMPTY, [
      create(1, { time: "09:30", dueAt: dueAtFromDay("2026-11-10", "09:30"), repeat: "weekly" }),
      op(1, { type: "setDue", day: "2026-11-16" }),
    ]).tasks;
    expect([task!.dueAt, task!.time, task!.repeat]).toEqual(["2026-11-16T09:30:00-03:00", "09:30", "weekly"]);
    expect(valid(op(1, { type: "setDue", day: "16/11/2026" }))).toBe(false);
  });
});

describe("desfazer exclusão", () => {
  const created = applyOperations(EMPTY, [create(1)]);
  const remove = op(1, { type: "delete", deletedAt: AT });
  const restore = op(1, { type: "restore" });

  it("o par ainda na fila se anula, e excluir de novo depois vale", () => {
    expect(applyOperations(created, [remove]).tasks).toHaveLength(0);
    expect(applyOperations(created, [remove, restore]).tasks).toHaveLength(1);
    expect(applyOperations(created, [remove, restore, { ...remove, id: id(999) }]).tasks).toHaveLength(0);
    // Sem a exclusão na fila (já subiu), não há o que fazer no aparelho.
    expect(applyOperations(created, [restore]).tasks).toHaveLength(1);
    expect(valid(restore)).toBe(true);
  });
});

describe("compras", () => {
  const purchase = (title: string, doneAt: string, extra: Partial<Purchase> = {}): Purchase => ({
    list: "market", space: null, title, priceCents: null, doneAt, ...extra,
  });
  const history = summarizeBought([
    purchase("Leite", "2026-11-01T12:00:00Z", { priceCents: 500, quantity: "2" }),
    purchase("leite", "2026-11-08T12:00:00Z", { quantity: "3" }),
    purchase("Pão francês", "2026-11-09T12:00:00Z", { image: "photo:a/b/1.jpg" }),
    purchase("Sabão", "2026-11-02T12:00:00Z", { list: "house" }),
    purchase("Café", "2026-11-03T12:00:00Z", { space: "couple" }),
  ]);
  const item = (n: number, title: string, extra: Partial<ListItem> = {}): ListItem => ({
    id: id(n), list: "market", title, priceCents: null, doneAt: null, createdAt: AT, ...extra,
  });
  const names = (typed = "", items: ListItem[] = [], space: "couple" | null = null) =>
    suggestPurchases({ history, items, list: "market", space, typed }).map((s) => s.title);

  it("junta os iguais, com os dados recentes, o último preço conhecido e sem foto", () => {
    const milk = history.find((entry) => entry.title === "leite")!;
    expect([milk.times, milk.quantity, milk.priceCents]).toEqual([2, "3", 500]);
    expect(history.find((entry) => entry.title === "Pão francês")!.image).toBeNull();
  });

  it("os mais comprados primeiro, só desta lista e deste espaço", () => {
    expect(names()).toEqual(["leite", "Pão francês"]);
    expect(names("", [], "couple")).toEqual(["Café"]);
  });

  it("não sugere o que já está esperando e filtra pelo começo das palavras, sem acento", () => {
    expect(names("", [item(1, "LEITE")])).toEqual(["Pão francês"]);
    expect(names("pao")).toEqual(["Pão francês"]);
    expect(names("fran")).toEqual(["Pão francês"]);
    expect(names("eite")).toEqual([]);
    // O nome já digitado por inteiro não precisa ser sugerido.
    expect(names("leite")).toEqual([]);
  });

  it("o que foi marcado ou tirado da lista continua sugerido, sem contar em dobro", () => {
    const bought = item(2, "Arroz", { doneAt: "2026-11-10T12:00:00Z" });
    expect(names("arr", [bought])).toEqual(["Arroz"]);
    const after = applyOperations(
      { ...EMPTY, listItems: [bought], bought: history },
      [op(2, { type: "delete", deletedAt: AT })],
    );
    expect(after.bought![0]!.title).toBe("Arroz");
    expect(rememberBought(after.bought, bought)).toBe(after.bought);
    const again = rememberBought(history, item(3, "Leite", { doneAt: "2026-11-12T12:00:00Z" }));
    expect(again.filter((e) => e.title === "Leite").map((e) => e.times)).toEqual([3]);
  });

  it("item de lista aceita imagem na criação e depois", () => {
    const made = create(4, { kind: "list_item", list: "market", dueAt: null, art: "fruit" });
    expect(applyOperations(EMPTY, [made]).listItems![0]!.image).toBe("art:fruit");
    expect(applyOperations(EMPTY, [made, op(4, { type: "setImage", art: null })]).listItems![0]!.image).toBeNull();
  });

  it("sugere a ilustração pelo nome do item", () => {
    const cases = {
      "Maçã": "apple", "Macarrão": "pasta", "Arroz": "rice", "Feijão preto": "beans", "Abacate": "avocado", "Maçã verde": "green-apple", "Cebola roxa": "red-onion", "Batata doce": "sweet-potato", "Água de coco": "coconut-water", "Pasta de dente": "hygiene", "Água sanitária": "cleaning", "Água com gás": "water",
      "Pão de forma": "bread", "Leite integral": "milk", "Ovos": "egg", "Papel higiênico": "hygiene",
      "Ração do gato": "pet", "Peito de frango": "chicken", "Pó de café": "coffee", "Cheiro-verde": "lettuce",
      "Lâmpada": "tool", "Sal grosso": "salt", "Salsicha": "sausage",
      "Creme de leite": "dairy", "Leite condensado": "sweet", "Queijo mussarela": "cheese", "Iogurte natural": "yogurt",
      "Manteiga": "butter", "Picanha": "steak", "Presunto": "ham", "Salmão": "fish", "Chocolate meio amargo": "chocolate",
      "Sorvete": "icecream", "Bolo de cenoura": "cake", "Bolacha recheada": "cookie", "Balas": "candy",
      "Banana prata": "banana", "Laranja": "orange", "Uva": "grape", "Morango": "strawberry", "Melancia": "watermelon",
      "Limão": "lemon", "Abacaxi": "pineapple", "Tomate": "tomato", "Cenoura": "carrot", "Cebola": "onion",
      "Batata": "potato", "Brócolis": "broccoli", "Alface": "lettuce", "Milho verde": "corn", "Alho": "garlic",
    };
    for (const [title, art] of Object.entries(cases)) expect(suggestShoppingArt(title), title).toBe(art);
    expect(suggestShoppingArt("Coisa qualquer")).toBeNull();
    // As sugestões de hábito não mudam.
    expect(suggestArt("Comer fruta")).toBe("food");
    expect(HABIT_ARTS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(SHOPPING_ARTS).size).toBe(SHOPPING_ARTS.length);
  });
});

describe("visão de todas as listas", () => {
  const item = (list: string, title: string, priceCents: number | null, doneAt: string | null = null) =>
    ({ id: title, list, title, priceCents, doneAt, createdAt: "2026-11-10T10:00:00Z" }) as ListItem;
  const items = [
    item("market", "Arroz", 2500),
    item("market", "Leite", null),
    item("market", "Pão", 800, "2026-11-10T12:00:00Z"),
    item("house", "Lâmpada", 1500),
  ];
  const lists = [
    { key: "market", name: "Mercado" },
    { key: "house", name: "Casa" },
    { key: "wishes", name: "Desejos" },
  ];

  it("agrupa só as listas que têm itens, na ordem dada", () => {
    expect(groupAllLists(items, lists).map((group) => group.key)).toEqual(["market", "house"]);
  });

  it("soma itens e o preço estimado do que falta", () => {
    expect(allListsSummary(groupAllLists(items, lists))).toEqual({
      lists: 2,
      itemCount: 4,
      openCount: 3,
      doneCount: 1,
      openCents: 4000,
      doneCents: 800,
      openWithoutPrice: 1,
    });
  });

  it("sem itens, tudo zerado", () => {
    expect(allListsSummary(groupAllLists([], lists)).itemCount).toBe(0);
  });
});

describe("ícones das listas e dos itens", () => {
  const AT = "2026-11-10T15:00:00Z";
  const listId = "00000000-0000-4000-8000-000000000501";
  const itemId = "00000000-0000-4000-8000-000000000502";
  const op = (n: number, rest: Record<string, unknown>) =>
    ({ id: `00000000-0000-4000-8000-0000000007${n}0`, ...rest }) as Operation;

  it("a lista criada aceita, troca e tira o ícone", () => {
    const queue = [
      op(1, { itemId: listId, type: "createList", name: "Festa", priced: true, createdAt: AT }),
      op(2, { itemId: listId, type: "setListIcon", art: "party" }),
    ];
    const data: TodayData = { tasks: [], habits: [] };
    expect(applyOperations(data, queue).lists?.[0]?.icon).toBe("party");
    const swapped = [...queue, op(3, { itemId: listId, type: "setListIcon", art: "gift" })];
    expect(applyOperations(data, swapped).lists?.[0]?.icon).toBe("gift");
    const removed = [...swapped, op(4, { itemId: listId, type: "setListIcon", art: null })];
    expect(applyOperations(data, removed).lists?.[0]?.icon).toBeNull();
  });

  it("recusa ícone fora da galeria", () => {
    expect(operationSchema.safeParse(op(1, { itemId: listId, type: "setListIcon", art: "inexistente" })).success).toBe(false);
    expect(operationSchema.safeParse(op(1, { itemId: listId, type: "setListIcon", art: "none" })).success).toBe(false);
  });

  it("o item pode ficar sem imagem, sem a sugerida pelo nome", () => {
    const data: TodayData = {
      tasks: [],
      habits: [],
      listItems: [{ id: itemId, list: "market", title: "Leite", priceCents: null, doneAt: null, createdAt: AT }],
    };
    expect(operationSchema.safeParse(op(1, { itemId, type: "setImage", art: "none" })).success).toBe(true);
    const next = applyOperations(data, [op(1, { itemId, type: "setImage", art: "none" })]);
    expect(next.listItems?.[0]?.image).toBe("art:none");
    expect(suggestShoppingArt("Leite")).toBe("milk");
  });

  it("a galeria de compras traz os novos desenhos", () => {
    expect(SHOPPING_ARTS).toEqual(expect.arrayContaining(["fish", "frozen", "party", "travel"]));
    expect(HABIT_ARTS).not.toContain("fish");
  });
});

describe("galeria por categoria", () => {
  it("toda ilustração aparece em alguma galeria, e nenhuma categoria repete ou tem chave inválida", () => {
    const seen = new Set<string>([...HABIT_ARTS, ...SHOPPING_ARTS]);
    for (const key of ART_KEYS) expect(seen.has(key), key).toBe(true);
    for (const category of [...HABIT_CATEGORIES, ...SHOPPING_CATEGORIES]) {
      expect(new Set(category.arts).size, category.key).toBe(category.arts.length);
      for (const key of category.arts) expect(ART_KEYS, `${category.key}/${key}`).toContain(key);
      expect(category.arts.length).toBeGreaterThan(0);
    }
  });

  it("os nomes das ilustrações cabem na regra do banco (letras minúsculas e hífen)", () => {
    for (const key of ART_KEYS) expect(key).toMatch(/^[a-z-]{1,30}$/);
  });

  it("hábitos têm mais opções que antes e as novas sugestões pelo nome funcionam", () => {
    expect(HABIT_ARTS.length).toBeGreaterThanOrEqual(40);
    expect(suggestArt("Correr no parque")).toBe("walk");
    expect(suggestArt("Tirar o lixo")).toBe("trash");
    expect(suggestArt("Pagar boleto")).toBe("card");
    expect(suggestArt("Ligar para o João")).toBe("heart");
  });

  it("uma tarefa aceita ilustração ao criar e ao trocar, e perde ao tirar", () => {
    const AT = "2026-11-10T15:00:00Z";
    const id = "00000000-0000-4000-8000-000000000701";
    const create = {
      id: "00000000-0000-4000-8000-000000000711",
      itemId: id,
      type: "create",
      kind: "task",
      title: "Levar o lixo",
      dueAt: null,
      createdAt: AT,
      art: "trash",
    } as Operation;
    const swap = { id: "00000000-0000-4000-8000-000000000712", itemId: id, type: "setImage", art: "home" } as Operation;
    const clear = { id: "00000000-0000-4000-8000-000000000713", itemId: id, type: "setImage", art: null } as Operation;
    const empty: TodayData = { tasks: [], habits: [] };
    expect(applyOperations(empty, [create]).tasks[0]!.image).toBe("art:trash");
    expect(applyOperations(empty, [create, swap]).tasks[0]!.image).toBe("art:home");
    expect(applyOperations(empty, [create, swap, clear]).tasks[0]!.image).toBeNull();
  });
});

describe("soma dos produtos entre listas", () => {
  const mk = (list: string, title: string, quantity: string | null, priceCents: number | null = null, doneAt: string | null = null) =>
    ({ id: `${list}-${title}-${quantity}`, list, title, quantity, priceCents, doneAt, createdAt: "2026-11-10T10:00:00Z" }) as ListItem;
  const lists = [{ key: "a", name: "Brigadeiro" }, { key: "b", name: "Pavê" }];

  it("1 chocolate no brigadeiro e 2 no pavê são 3 chocolates", () => {
    const [chocolate] = sumProducts([mk("a", "Chocolate", "1"), mk("b", "chocolate ", "2")], lists);
    expect(chocolate).toMatchObject({ quantity: "3 un", lists: [{ key: "a" }, { key: "b" }] });
    expect(chocolate!.items).toHaveLength(2);
  });

  it("junta o mesmo produto escrito com acento, caixa ou espaço diferente", () => {
    expect(sumProducts([mk("a", "Pão Francês", "2"), mk("b", "pao  frances", "3")], lists)).toHaveLength(1);
  });

  it("sem quantidade conta 1; soma g com kg e ml com l", () => {
    expect(sumProducts([mk("a", "Leite", null), mk("b", "Leite", "2")], lists)[0]!.quantity).toBe("3 un");
    expect(sumProducts([mk("a", "Açúcar", "500 g"), mk("b", "Açúcar", "1,5kg")], lists)[0]!.quantity).toBe("2 kg");
    expect(sumProducts([mk("a", "Leite", "500ml"), mk("b", "Leite", "1 l")], lists)[0]!.quantity).toBe("1,5 l");
  });

  it("unidades que não se misturam ficam lado a lado, e o que não é número aparece avisado", () => {
    expect(sumProducts([mk("a", "Farinha", "2"), mk("b", "Farinha", "500 g")], lists)[0]!.quantity).toBe("2 un + 500 g");
    expect(sumProducts([mk("a", "Sal", "um pouco"), mk("b", "Sal", "2")], lists)[0]!.quantity).toBe("2 un + 1 sem quantidade exata");
    expect(sumProducts([mk("a", "Ovo", "2 pacotes"), mk("b", "Ovo", "1 pacote")], lists)[0]!.quantity).toBe("3 pacote");
  });

  it("só soma o que falta comprar e soma o preço estimado", () => {
    const [arroz] = sumProducts(
      [mk("a", "Arroz", "1", 2000), mk("b", "Arroz", "1", 2500), mk("b", "Arroz", "9", 9999, "2026-11-10T12:00:00Z")],
      lists,
    );
    expect(arroz).toMatchObject({ quantity: "2 un", priceCents: 4500 });
    expect(sumProducts([mk("a", "Sal", null)], lists)[0]!.priceCents).toBeNull();
  });

  it("vem em ordem alfabética", () => {
    expect(sumProducts([mk("a", "Uva", "1"), mk("a", "Açúcar", "1")], lists).map((p) => p.title)).toEqual(["Açúcar", "Uva"]);
  });

  it("lê quantidades escritas de formas comuns", () => {
    expect(parseQuantity("500g")).toEqual({ amount: 500, unit: "g" });
    expect(parseQuantity("2,5 Kg")).toEqual({ amount: 2500, unit: "g" });
    expect(parseQuantity("3 unidades")).toEqual({ amount: 3, unit: "un" });
    expect(parseQuantity("dois")).toBeNull();
  });
});
