import { beforeEach, describe, expect, it } from "vitest";
import { readRecipeTimers } from "@aurevo/core";
import { claimRing, startStepTimer, stopStepTimer } from "./recipe-timers";

const KEY = "aurevo-receita-cronometros";
const store = new Map<string, string>();
const saved = () => readRecipeTimers(store.get(KEY) ?? null);

beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
});

describe("cronômetros das receitas guardados no aparelho (RN-211)", () => {
  it("começa, guarda a hora em que acaba e para", () => {
    const before = Date.now();
    startStepTimer({ id: "a", title: "Bolo · Forno", seconds: 600 });
    const [timer] = saved();
    expect(timer).toMatchObject({ id: "a", title: "Bolo · Forno", seconds: 600, rung: false });
    expect(timer!.endsAt).toBeGreaterThanOrEqual(before + 600_000);
    stopStepTimer("a");
    expect(saved()).toEqual([]);
  });

  it("vários cronômetros convivem, e reiniciar o mesmo não duplica", () => {
    startStepTimer({ id: "a", title: "A", seconds: 60 });
    startStepTimer({ id: "b", title: "B", seconds: 120 });
    startStepTimer({ id: "a", title: "A", seconds: 60 });
    expect(saved().map((t) => t.id).sort()).toEqual(["a", "b"]);
  });

  it("só uma aba reivindica o toque: a segunda não recebe nada", () => {
    startStepTimer({ id: "a", title: "A", seconds: 60 });
    expect(claimRing(["a"])).toEqual(["a"]);
    expect(claimRing(["a"])).toEqual([]);
    expect(saved()[0]!.rung).toBe(true);
  });

  it("reivindicar um que não existe mais, ou nada, não grava nem quebra", () => {
    expect(claimRing(["fantasma"])).toEqual([]);
    expect(claimRing([])).toEqual([]);
    expect(store.has(KEY)).toBe(false);
  });

  it("um que já tocou continua na lista até ser dispensado", () => {
    startStepTimer({ id: "a", title: "A", seconds: 60 });
    claimRing(["a"]);
    expect(saved()).toHaveLength(1);
    stopStepTimer("a");
    expect(saved()).toHaveLength(0);
  });

  it("dado corrompido no aparelho não quebra: começa do zero", () => {
    store.set(KEY, "{isso não é json");
    expect(claimRing(["a"])).toEqual([]);
    startStepTimer({ id: "a", title: "A", seconds: 60 });
    expect(saved()).toHaveLength(1);
  });
});

describe("espelho no servidor para o aviso push (RN-212)", () => {
  type Call = { url: string; method: string; body: Record<string, unknown> };
  const calls: Call[] = [];
  const permission = (value: string | undefined) => {
    (globalThis as { Notification?: unknown }).Notification = value === undefined ? undefined : { permission: value };
  };

  beforeEach(() => {
    calls.length = 0;
    (globalThis as { fetch?: unknown }).fetch = async (url: string, init: { method: string; body: string }) => {
      calls.push({ url, method: init.method, body: JSON.parse(init.body) as Record<string, unknown> });
      return { ok: true };
    };
  });

  it("com a permissão dada, começar registra no servidor o título e a hora em que acaba", () => {
    permission("granted");
    startStepTimer({ id: "a", title: "Bolo · Forno", seconds: 600 });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ url: "/api/recipe-timers", method: "POST" });
    expect(calls[0]!.body).toMatchObject({ id: "a", title: "Bolo · Forno" });
    expect(calls[0]!.body.endsAt).toBe(saved()[0]!.endsAt);
  });

  it("parar cancela no servidor", () => {
    permission("granted");
    startStepTimer({ id: "a", title: "A", seconds: 60 });
    stopStepTimer("a");
    expect(calls.map((c) => c.method)).toEqual(["POST", "DELETE"]);
    expect(calls[1]!.body).toEqual({ id: "a" });
  });

  it("tocou aqui com o app aberto: cancela no servidor, uma vez por cronômetro", () => {
    permission("granted");
    startStepTimer({ id: "a", title: "A", seconds: 60 });
    claimRing(["a"]);
    claimRing(["a"]); // a segunda aba não toca nem cancela de novo
    expect(calls.map((c) => c.method)).toEqual(["POST", "DELETE"]);
  });

  it("sem a permissão de avisos (ou sem suporte), nada vai para o servidor e o cronômetro funciona", () => {
    for (const value of ["default", "denied", undefined]) {
      calls.length = 0;
      store.clear();
      permission(value);
      startStepTimer({ id: "a", title: "A", seconds: 60 });
      stopStepTimer("a");
      expect(calls).toEqual([]);
      expect(saved()).toEqual([]);
    }
  });

  it("falha de rede no servidor não atrapalha o cronômetro", () => {
    permission("granted");
    (globalThis as { fetch?: unknown }).fetch = async () => {
      throw new Error("sem rede");
    };
    startStepTimer({ id: "a", title: "A", seconds: 60 });
    expect(saved()).toHaveLength(1);
  });
});
