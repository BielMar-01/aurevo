import { formatBRL } from "@aurevo/core";

/** Centavos no formato que a pessoa digita: "1.400,00". */
export const asInput = (cents: number) => formatBRL(cents).replace(/R\$\s*/, "");
