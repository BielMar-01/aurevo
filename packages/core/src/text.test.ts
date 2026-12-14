import { describe, expect, it } from "vitest";
import { oneLine } from "./text";

describe("oneLine", () => {
  it("troca quebras de linha por um espaço", () => {
    expect(oneLine("Comprar\npão\r\n  e leite")).toBe("Comprar pão e leite");
  });
  it("tira os espaços das pontas e não mexe no resto", () => {
    expect(oneLine("  Ligar para a mãe  ")).toBe("Ligar para a mãe");
    expect(oneLine("a  b")).toBe("a  b");
  });
});
