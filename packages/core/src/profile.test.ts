import { describe, expect, it } from "vitest";
import { activeSummary, firstNameOf, recentWeeks, sanitizeError, screenName } from "./profile";

const TODAY = "2026-11-30";

describe("firstNameOf", () => {
  it("pega o primeiro nome inteiro", () => {
    expect(firstNameOf("  Teste Base  ")).toBe("Teste");
    expect(firstNameOf("Jessica\tSouza")).toBe("Jessica");
    expect(firstNameOf("")).toBe("");
  });
});

describe("dias ativos", () => {
  it("conta o total, a sequência e os últimos 30 dias", () => {
    const days = ["2026-11-30", "2026-11-29", "2026-11-28", "2026-11-20", "2026-11-01", "2026-10-31", "2026-12-05"];
    expect(activeSummary(days, TODAY)).toEqual({ total: 6, streak: 3, last30: 5 });
  });

  it("mantém a sequência enquanto hoje ainda não tem nada, e zera depois de um dia parado", () => {
    expect(activeSummary(["2026-11-29", "2026-11-28"], TODAY).streak).toBe(2);
    expect(activeSummary(["2026-11-28"], TODAY).streak).toBe(0);
    expect(activeSummary([], TODAY)).toEqual({ total: 0, streak: 0, last30: 0 });
  });

  it("monta as semanas de segunda a domingo", () => {
    const days = recentWeeks(TODAY, 12);
    expect(days).toHaveLength(84);
    expect(new Date(`${days[0]}T12:00:00Z`).getUTCDay()).toBe(1);
    expect(days).toContain(TODAY);
    expect(days.at(-1)).toBe("2026-12-06");
  });
});

describe("registro de falhas", () => {
  it("tira o que pode ser conteúdo de alguém", () => {
    const out = sanitizeError(
      'Falhou "Consulta da Maria" de ana@ex.com, id 7f3a1c9e-1111-4222-8333-abcdefabcdef, ' +
        "convite AUR-ABCDEFGH, valor 125000, Key (title)=(Remédio)",
    );
    for (const secret of ["Maria", "ana@ex.com", "7f3a1c9e", "ABCDEFGH", "125000", "Remédio"]) {
      expect(out).not.toContain(secret);
    }
    expect(out).toContain("Falhou [texto]");
  });

  it("mantém o que ajuda a achar a falha", () => {
    expect(sanitizeError("TypeError: x is not a function")).toBe("TypeError: x is not a function");
  });

  it("limpa o nome da tela", () => {
    expect(screenName("/convite/AUR-ABCDEFGH?x=1#y")).toBe("/convite/[codigo]");
    expect(screenName("/lancar/7f3a1c9e-1111-4222-8333-abcdefabcdef")).toBe("/lancar/[id]");
    expect(screenName("")).toBe("/");
  });
});

describe("sanitizeError com chaves e tokens", () => {
  it("troca JWT, chaves do Supabase e hashes, e deixa o texto comum", () => {
    const jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.abcDEF123_-xyzABC";
    expect(sanitizeError(`falhou com ${jwt} agora`)).toBe("falhou com [chave] agora");
    expect(sanitizeError("chave sb_publishable_AbCdEf123456789012345678901 vazou")).toBe("chave [chave] vazou");
    expect(sanitizeError("hash 5d41402abc4b2a76b9719d911017c592a1b2 fim")).toBe("hash [chave] fim");
    expect(sanitizeError("Failed to fetch")).toBe("Failed to fetch");
    expect(sanitizeError("um_nome_de_funcao_bem_longo_sem_numeros_aqui")).toBe("um_nome_de_funcao_bem_longo_sem_numeros_aqui");
  });
});
