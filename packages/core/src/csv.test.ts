import { describe, expect, it } from "vitest";
import { csvAmount, toCsv } from "./csv";

describe("toCsv", () => {
  it("separa por ponto e vírgula, protege aspas e começa com BOM", () => {
    expect(toCsv([["a", 'diz "oi"; tchau', null, 3]])).toBe('﻿"a";"diz ""oi""; tchau";"";"3"\r\n');
  });

  it.each(["=1+1", "+55", "-2+3", "@SUM(A1)", "\tx"])("não deixa %j virar fórmula", (text) => {
    expect(toCsv([[text]])).toContain(`"'${text}"`);
  });

  it("valor negativo continua sendo número", () => {
    expect(csvAmount(-123_450)).toBe("-1234,50");
    expect(csvAmount(5)).toBe("0,05");
    expect(toCsv([[csvAmount(-5)]])).toBe('﻿"-0,05"\r\n');
  });
});
