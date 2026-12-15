import { describe, expect, it } from "vitest";
import { shouldWatch, WATCH_MS } from "./watch";

const base = { shared: true, visible: true, online: true, status: "idle", queued: 0 };

describe("verificar mudanças do Casal e da Família (RN-202)", () => {
  it("verifica quando há espaço compartilhado, tela visível, rede e nada pendente", () => {
    expect(shouldWatch(base)).toBe(true);
  });

  it("o intervalo é curto, mas não encosta em martelar o servidor", () => {
    expect(WATCH_MS).toBeGreaterThanOrEqual(5_000);
    expect(WATCH_MS).toBeLessThan(30_000);
  });

  it.each([
    ["sem Casal nem Família", { shared: false }],
    ["tela escondida", { visible: false }],
    ["sem rede", { online: false }],
    ["com erro (a nova tentativa em 30 s cuida)", { status: "error" }],
    ["sincronizando agora", { status: "syncing" }],
    ["com ações na fila (o reenvio cuida)", { queued: 2 }],
  ])("não verifica %s", (_name, change) => {
    expect(shouldWatch({ ...base, ...change })).toBe(false);
  });
});
