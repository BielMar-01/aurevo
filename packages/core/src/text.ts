/** Texto de uma linha que quebra em vez de cortar: tira as quebras coladas de outro lugar. */
export function oneLine(text: string): string {
  return text.replace(/\s*[\r\n]+\s*/g, " ").trim();
}
