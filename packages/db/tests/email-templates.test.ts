import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dir = new URL("../supabase/templates/", import.meta.url);
const generator = new URL("gerar-emails.mjs", dir).href;

interface Template {
  subject: string;
  supabase: string;
  variables: string[];
  html: string;
}
const { templates, SITE } = (await import(/* @vite-ignore */ generator)) as {
  templates: Record<string, Template>;
  SITE: string;
};

/** As variáveis que o Supabase documenta para os modelos de e-mail. */
const ALLOWED = new Set(["ConfirmationURL", "Token", "TokenHash", "SiteURL", "Email", "NewEmail", "RedirectTo"]);

describe("modelos de e-mail do Supabase", () => {
  it("os arquivos .html estão em dia com o gerador", () => {
    for (const [name, t] of Object.entries(templates)) {
      expect(readFileSync(new URL(`${name}.html`, dir), "utf8"), `${name}.html: rode o gerador`).toBe(t.html);
    }
  });

  it("cobrem os seis e-mails do Auth, com assunto próprio", () => {
    expect(Object.values(templates).map((t) => t.supabase).sort()).toEqual(
      ["Change email address", "Confirm signup", "Invite user", "Magic Link", "Reauthentication", "Reset password"],
    );
    for (const t of Object.values(templates)) expect(t.subject).toMatch(/Aurevo/);
  });

  for (const [name, t] of Object.entries(templates)) {
    describe(name, () => {
      it("usa só variáveis documentadas e todas as declaradas", () => {
        const used = [...t.html.matchAll(/\{\{\s*\.(\w+)\s*\}\}/g)].map((m) => m[1]!);
        for (const v of used) expect(ALLOWED.has(v), `variável ${v}`).toBe(true);
        for (const declared of t.variables) expect(t.html).toContain(declared);
        // O nome digitado no cadastro não entra: seria texto escolhido por outra pessoa.
        expect(t.html).not.toMatch(/\.Data|user_metadata|full_name/);
      });

      it("tem idioma, título, texto de pré-visualização e modo escuro", () => {
        expect(t.html).toContain('lang="pt-BR"');
        expect(t.html).toMatch(/<title>.+<\/title>/);
        expect(t.html).toContain("prefers-color-scheme: dark");
        expect(t.html).toContain('name="color-scheme"');
      });

      it("não carrega scripts, formulários nem recursos de terceiros", () => {
        expect(t.html).not.toMatch(/<script|<form|<iframe|<link /i);
        const urls = [...t.html.matchAll(/(?:src|href)="(https?:[^"]+)"/g)].map((m) => m[1]!);
        for (const url of urls) expect(url.startsWith(SITE), url).toBe(true);
      });

      it("não traz o endereço da confirmação pronto do Supabase, que gasta o código ao abrir", () => {
        expect(t.html).not.toContain("ConfirmationURL");
      });
    });
  }

  it("os links com código levam à página de confirmação, com o tipo certo", () => {
    const type = (name: string) => templates[name]!.html.match(/confirmar\?token_hash=\{\{ \.TokenHash \}\}&amp;type=(\w+)/)?.[1];
    expect(type("confirmacao-cadastro")).toBe("signup");
    expect(type("convite")).toBe("invite");
    expect(type("link-magico")).toBe("magiclink");
    expect(type("redefinir-senha")).toBe("recovery");
    expect(type("troca-email")).toBe("email_change");
    expect(templates["reautenticacao"]!.html).not.toContain("/confirmar");
  });
});
