"use client";

import { BILL_REPEATS, type BillRepeat, type BillRule } from "@aurevo/core";
import { useState } from "react";
import { Field, SelectField } from "@/components/fields";

const INTERVAL_LABEL: Record<BillRepeat, string> = {
  weekly: "A cada quantas semanas",
  monthly: "A cada quantos meses",
  yearly: "A cada quantos anos",
};

/** Repetição de uma conta ou de uma receita esperada. */
export function BillRepeatFields({ rule }: { rule?: BillRule | null }) {
  const [repeat, setRepeat] = useState<BillRepeat | "">(rule?.repeat ?? "");
  return (
    <>
      <SelectField
        label="Repetição"
        name="repeat"
        value={repeat}
        onChange={(e) => setRepeat(e.target.value as BillRepeat | "")}
        options={[
          { value: "", label: "Uma vez só" },
          ...Object.entries(BILL_REPEATS).map(([value, label]) => ({ value, label })),
        ]}
      />
      {repeat && (
        <div className="flex flex-wrap gap-3">
          <div className="min-w-0 flex-1 basis-36">
            <Field
              label={INTERVAL_LABEL[repeat]}
              name="every"
              type="number"
              min={1}
              max={24}
              inputMode="numeric"
              defaultValue={rule?.every ?? 1}
            />
          </div>
          <div className="min-w-0 flex-1 basis-36">
            <Field label="Até quando (opcional)" name="until" type="date" defaultValue={rule?.until ?? ""} />
          </div>
        </div>
      )}
    </>
  );
}
