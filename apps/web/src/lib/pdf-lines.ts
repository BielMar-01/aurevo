/**
 * Texto de um PDF, linha por linha, lido no aparelho (o arquivo não é enviado). A biblioteca só é
 * baixada quando a pessoa escolhe um PDF.
 */
export async function pdfLines(bytes: ArrayBuffer, maxPages = 60): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes) });
  const doc = await task.promise;
  const lines: string[] = [];
  try {
    for (let n = 1; n <= Math.min(doc.numPages, maxPages); n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      // Itens na mesma altura (com folga de 2 pontos) formam uma linha; da esquerda para a direita.
      const rows: { y: number; parts: { x: number; text: string }[] }[] = [];
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const x = item.transform[4] as number;
        const y = item.transform[5] as number;
        const row = rows.find((r) => Math.abs(r.y - y) <= 2);
        if (row) row.parts.push({ x, text: item.str });
        else rows.push({ y, parts: [{ x, text: item.str }] });
      }
      rows.sort((a, b) => b.y - a.y);
      for (const row of rows) lines.push(row.parts.sort((a, b) => a.x - b.x).map((p) => p.text).join(" "));
    }
  } finally {
    await task.destroy();
  }
  return lines;
}
