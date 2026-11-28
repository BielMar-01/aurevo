/** Marca de ordem de bytes: sem ela a planilha erra os acentos. */
const BOM = String.fromCharCode(0xfeff);
/** Valores como -12,50 são número, não fórmula. */
const NUMBER = /^-?\d+(,\d+)?$/;

/** CSV para planilhas em português, separado por ponto e vírgula. */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const cell = (value: string | number | null | undefined) => {
    let text = value === null || value === undefined ? "" : String(value);
    // Um texto começando assim seria executado como fórmula pela planilha.
    if (typeof value === "string" && !NUMBER.test(text) && /^[=+\-@\t\r]/.test(text)) {
      text = `'${text}`;
    }
    return `"${text.replaceAll('"', '""')}"`;
  };
  return `${BOM}${rows.map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}

/** Centavos como número que a planilha entende em português: -1234,50. */
export function csvAmount(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}
