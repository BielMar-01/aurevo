import type { NextRequest } from "next/server";
import { json } from "./api";

/** O aparelho já manda a foto reduzida; isto é só a trava. */
const MAX_BYTES = 300 * 1024;

/** O corpo do pedido como JPEG, ou a resposta de erro pronta. */
export async function readJpeg(
  request: NextRequest,
): Promise<{ bytes: Uint8Array } | { response: Response }> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return { response: json({ error: "too_large" }, 413) };
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_BYTES) return { response: json({ error: "too_large" }, 413) };
  // Confere pelo conteúdo, não pelo nome: precisa começar como um JPEG.
  if (bytes.length < 100 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return { response: json({ error: "invalid" }, 400) };
  }
  return { bytes };
}

/** Uma foto privada: nada fica guardado, para outra conta no aparelho não a ver depois. */
export const photoResponse = (file: Blob) =>
  new Response(file, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
