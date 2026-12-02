import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { Landing } from "./landing";

// A apresentação é a página que os buscadores e as redes sociais mostram.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  // O título vem do padrão do site, sem o sufixo repetido.
  title: { absolute: "Aurevo: sua vida com mais clareza" },
};

export default async function Home() {
  await connection();
  const supabase = await createClient();
  if (supabase) {
    const { data } = await supabase.auth.getClaims();
    // Quem já tem sessão vai direto para o dia.
    if (data?.claims) redirect("/hoje");
  }
  return <Landing />;
}
