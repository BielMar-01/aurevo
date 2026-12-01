import { apiSession, json } from "@/lib/server/api";

/** De quem é a sessão, para o "+" criar coisas a partir de qualquer tela. */
export async function GET() {
  const session = await apiSession();
  if ("response" in session) return session.response;
  return json({ userId: session.userId });
}
