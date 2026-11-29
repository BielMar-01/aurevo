import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { KIDS_COOKIE, KIDS_DEVICE_COOKIE } from "@/lib/kids-cookie";
import { KidsScreen } from "./kids-screen";

export const metadata: Metadata = { title: "Modo criança" };

/**
 * O HTML não leva dado nenhum, para poder ficar guardado no aparelho e abrir sem rede.
 * Os dados vêm de /api/kids.
 */
export default async function KidsPage() {
  await connection();
  const jar = await cookies();
  if (!jar.has(KIDS_COOKIE) && !jar.has(KIDS_DEVICE_COOKIE)) redirect("/hoje");
  return <KidsScreen />;
}
