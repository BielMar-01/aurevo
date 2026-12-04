import { describe, expect, it } from "vitest";
import { featureOfPath } from "./usage";

describe("função de um endereço", () => {
  it("usa o primeiro trecho", () => {
    expect(featureOfPath("/habitos")).toBe("habitos");
    expect(featureOfPath("/treinos/treinar")).toBe("treinos");
  });
  it("ignora o que não é contado", () => {
    expect(featureOfPath("/admin")).toBeNull();
    expect(featureOfPath("/")).toBeNull();
    expect(featureOfPath("/kids")).toBeNull();
  });
});
