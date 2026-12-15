import { Heading } from "@/components/ui";
import { ScrollText } from "lucide-react";
import type { Metadata } from "next";
import { SignOutButton } from "@/components/sign-out-button";
import { DeleteAccount } from "../../espacos/delete-account";
import { Demo, SettingsLinks, SettingsPage, settingsSession } from "../parts";

export const metadata: Metadata = { title: "Conta e dados" };

export default async function AccountSettingsPage() {
  const session = await settingsSession();
  if (!session) return <Demo title="Conta e dados" />;
  return (
    <SettingsPage title="Conta e dados">
      <section className="card">
        <Heading level={2}>Seus dados</Heading>
        <p className="mt-1 text-ink-muted">
          Baixe uma cópia do que é seu. O arquivo tem informações pessoais: guarde com cuidado.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {/* Download de arquivo, não navegação entre telas. */}
          <a href="/api/export" download className="button-ghost">
            Todos os dados (JSON)
          </a>
          <a href="/api/export?formato=csv" download className="button-ghost">
            Lançamentos (planilha)
          </a>
        </div>
      </section>
      <section aria-label="Falhas do app" className="card py-2">
        <SettingsLinks
          links={[
            {
              href: "/perfil/falhas",
              title: "Registro de falhas",
              text: "O que deu errado no app, sem o seu conteúdo.",
              icon: ScrollText,
            },
          ]}
        />
      </section>
      <div>
        <SignOutButton />
        <div className="mt-4">
          <DeleteAccount />
        </div>
      </div>
    </SettingsPage>
  );
}
