import type { Metadata } from "next";
import { signOut } from "@/app/(auth)/actions";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Espaços" };

export default async function SpacesPage() {
  const supabase = await createClient();

  if (!supabase) {
    return (
      <>
        <PageHeader title="Espaços" />
        <EmptyState>Entre com uma conta para ver seus espaços.</EmptyState>
      </>
    );
  }

  // A RLS devolve só os espaços de que a pessoa participa (RN-014).
  const { data: spaces, error } = await supabase.from("spaces").select("id, name").order("created_at");

  return (
    <>
      <PageHeader title="Espaços" />
      {error ? (
        <EmptyState>Não consegui carregar seus espaços. Atualize a página para tentar de novo.</EmptyState>
      ) : (
        <ul className="card divide-y divide-line py-2">
          {spaces.map((space) => (
            <li key={space.id} className="py-4 font-semibold">
              {space.name}
            </li>
          ))}
        </ul>
      )}
      <form action={signOut} className="mt-6">
        <button className="button-ghost">Sair da conta</button>
      </form>
    </>
  );
}
