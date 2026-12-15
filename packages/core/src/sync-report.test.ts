import { describe, expect, it } from "vitest";
import { rejectionReport } from "./sync-report";

const ops = (types: string[]) => types.map((type, i) => ({ id: `op${i}`, type }));
const ok = (id: string) => ({ id, status: "applied" });
const no = (id: string) => ({ id, status: "rejected" });

describe("alerta de recusas na sincronização", () => {
  it("sem recusa, não há relatório", () => {
    expect(rejectionReport(ops(["create", "setDone"]), [ok("op0"), ok("op1")])).toBeNull();
  });

  it("uma recusa entre várias: relata o tipo, sem ser grave", () => {
    const report = rejectionReport(ops(["create", "logWorkout", "setDone", "setDone"]), [ok("op0"), no("op1"), ok("op2"), ok("op3")])!;
    expect(report.message).toBe("1 operação recusada na sincronização (de 4)");
    expect(report.detail).toBe("logWorkout: 1");
    expect(report.serious).toBe(false);
  });

  it("várias recusas num lote são graves, e os tipos são contados", () => {
    const report = rejectionReport(ops(["logWorkout", "logWorkout", "logWorkout", "setDone"]), [no("op0"), no("op1"), no("op2"), ok("op3")])!;
    expect(report.serious).toBe(true);
    expect(report.detail).toBe("logWorkout: 3");
  });

  it("lote inteiro recusado é grave, mesmo sendo uma operação só", () => {
    expect(rejectionReport(ops(["logWorkout"]), [no("op0")])!.serious).toBe(true);
  });

  it("nunca leva conteúdo: só tipos e contagens", () => {
    const report = rejectionReport([{ id: "a", type: "create" }], [no("a")])!;
    expect(report.message + report.detail).not.toMatch(/título|valor|Pagar/);
  });
});
