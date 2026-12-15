import { describe, expect, it } from "vitest";
import { factorLabel, formatAmount, PORTION_FACTORS, scaleQuantity } from "./recipe-scale";

const x = (text: string, factor: number) => scaleQuantity(text, factor).text;

describe("ajustar porções (RN-210)", () => {
  it("multiplica o número do começo e mantém a unidade como foi escrita", () => {
    expect(x("2 xícaras", 2)).toBe("4 xícaras");
    expect(x("500g", 2)).toBe("1000g");
    expect(x("1,5 kg", 2)).toBe("3 kg");
    expect(x("3 ovos", 3)).toBe("9 ovos");
    expect(x("200 ml", 0.5)).toBe("100 ml");
  });

  it("entende frações, números mistos e os caracteres ½ ¼ ¾", () => {
    expect(x("1/2 xícara", 2)).toBe("1 xícara");
    expect(x("1 1/2 colher de sopa", 2)).toBe("3 colheres de sopa");
    expect(x("½ xícara", 3)).toBe("1 1/2 xícaras");
    expect(x("1½ xícara", 2)).toBe("3 xícaras");
    expect(x("3/4 xícara", 2)).toBe("1 1/2 xícaras");
  });

  it("escreve o resultado do jeito de receita: frações simples ou decimal com vírgula", () => {
    expect(formatAmount(0.5)).toBe("1/2");
    expect(formatAmount(0.25)).toBe("1/4");
    expect(formatAmount(1 / 3)).toBe("1/3");
    expect(formatAmount(2.5)).toBe("2 1/2");
    expect(formatAmount(1.2)).toBe("1,2");
    expect(formatAmount(3)).toBe("3");
    expect(formatAmount(2.999)).toBe("3");
    expect(x("1 xícara", 0.5)).toBe("1/2 xícara");
    expect(x("1 cebola", 1 / 3)).toBe("1/3 cebola");
  });

  it("a medida concorda com a quantidade: mais de 1 vai para o plural, 1 ou menos volta ao singular", () => {
    expect(x("1 xícara", 2)).toBe("2 xícaras");
    expect(x("2 xícaras", 0.5)).toBe("1 xícara");
    expect(x("1 colher de chá", 3)).toBe("3 colheres de chá");
    expect(x("1 porção", 2)).toBe("2 porções");
    expect(x("2 dentes de alho", 0.5)).toBe("1 dente de alho");
    expect(x("1 Xícara", 2)).toBe("2 Xícaras");
  });

  it("palavras que não são medidas conhecidas e abreviações ficam como estão", () => {
    expect(x("2 g", 2)).toBe("4 g");
    expect(x("2 cs", 2)).toBe("4 cs");
    expect(x("1 abobrinha", 2)).toBe("2 abobrinha");
  });

  it("intervalos mudam dos dois lados", () => {
    expect(x("2 a 3 dentes", 2)).toBe("4 a 6 dentes");
    expect(x("2-3 colheres", 2)).toBe("4-6 colheres");
    expect(x("1 ou 2 ovos", 2)).toBe("2 ou 4 ovos");
  });

  it("só o primeiro número muda: o resto do texto, como a lata de 395 g, fica", () => {
    expect(x("1 lata (395 g)", 2)).toBe("2 latas (395 g)");
  });

  it("o que não começa com número, e o texto vazio, ficam como estão", () => {
    for (const text of ["a gosto", "uma pitada", "um pouco", ""]) {
      expect(scaleQuantity(text, 2)).toEqual({ text, scaled: false });
    }
    expect(scaleQuantity(null, 2)).toEqual({ text: "", scaled: false });
    expect(scaleQuantity(undefined, 2).scaled).toBe(false);
  });

  it("fator 1 não muda nada, e fator inválido também não", () => {
    expect(scaleQuantity("2 xícaras", 1)).toEqual({ text: "2 xícaras", scaled: true });
    expect(x("2 xícaras", 0)).toBe("2 xícaras");
    expect(x("2 xícaras", -1)).toBe("2 xícaras");
    expect(x("2 xícaras", Number.NaN)).toBe("2 xícaras");
  });

  it("denominador zero não quebra", () => {
    expect(x("1/0 xícara", 2)).toBe("2/0 xícara");
  });

  it("os fatores da tela têm rótulo legível", () => {
    expect(PORTION_FACTORS).toContain(1);
    expect(PORTION_FACTORS.map(factorLabel)).toEqual(["½×", "1×", "2×", "3×", "4×", "6×"]);
  });
});
