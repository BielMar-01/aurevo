// Gera os modelos de e-mail do Supabase Auth, todos no mesmo desenho.
//   node packages/db/supabase/templates/gerar-emails.mjs
// Os arquivos .html daqui são colados no painel do Supabase (veja docs/tech/emails-do-supabase.md).
// Só entram variáveis que o Supabase documenta: ConfirmationURL, Token, TokenHash, SiteURL, Email e
// NewEmail. O nome da pessoa NÃO entra: ele é digitado por quem se cadastra, e qualquer um poderia
// usar o e-mail de outra pessoa para fazer o Supabase enviar um texto escolhido por ele.
import { writeFileSync } from "node:fs";

/** Endereço fixo: o e-mail precisa funcionar mesmo que a URL do site no Supabase esteja errada. */
export const SITE = "https://aurevo-one-pied.vercel.app";

const C = {
  paper: "#f3eee2",
  card: "#fffdf7",
  line: "#d8cdb4",
  ink: "#1b2430",
  muted: "#4a5265",
  sun: "#f2d45c",
  // No modo escuro do programa de e-mail.
  darkPaper: "#151a23",
  darkCard: "#1e2532",
  darkLine: "#394357",
  darkInk: "#efe8d8",
  darkMuted: "#bdb7a8",
};
const SERIF = "Newsreader, Georgia, 'Times New Roman', serif";
const SANS = "'IBM Plex Sans', 'Segoe UI', Helvetica, Arial, sans-serif";

const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

/** Um parágrafo; `muted` para o que é secundário. */
const paragraph = (html, muted = false) =>
  `<p class="${muted ? "muted" : "ink"}" style="margin:0 0 16px;font:16px/1.6 ${SANS};color:${muted ? C.muted : C.ink}">${html}</p>`;

/** Botão à prova de programas de e-mail: uma tabela com a cor de fundo na própria célula. */
const button = (href, label) => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px">
    <tr><td class="btn" bgcolor="${C.ink}" style="border-radius:8px;background:${C.ink}">
      <a class="btn-link" href="${href}" style="display:inline-block;padding:14px 28px;font:600 17px/1.2 ${SANS};color:${C.paper};text-decoration:none;border-radius:8px">${label}</a>
    </td></tr>
  </table>`;

/** O endereço por extenso, para quem não consegue tocar no botão. */
const fallback = (href) =>
  paragraph(`Se o botão não abrir, copie este endereço no navegador:<br><a href="${href}" class="link" style="color:#2747a8;word-break:break-all">${href}</a>`, true);

/** Um código curto, no estilo de um recado colado no caderno. */
const code = (token) => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px">
    <tr><td class="note" bgcolor="${C.sun}" style="background:${C.sun};border-radius:6px;padding:14px 26px">
      <span style="font:600 34px/1 ${SERIF};letter-spacing:8px;color:${C.ink}">${token}</span>
    </td></tr>
  </table>`;

const layout = ({ title, preheader, body, reason }) => `<!doctype html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escape(title)}</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  a { text-decoration: none; }
  @media (max-width: 620px) { .shell { padding: 12px !important; } .inner { padding: 24px 20px !important; } h1 { font-size: 26px !important; } }
  @media (prefers-color-scheme: dark) {
    .bg { background: ${C.darkPaper} !important; }
    .card { background: ${C.darkCard} !important; border-color: ${C.darkLine} !important; }
    .ink, h1 { color: ${C.darkInk} !important; }
    .muted { color: ${C.darkMuted} !important; }
    .link { color: #a3b8ff !important; }
    .btn { background: ${C.sun} !important; }
    .btn-link { color: ${C.ink} !important; }
    .rule { border-color: ${C.darkLine} !important; }
  }
</style>
</head>
<body class="bg" style="margin:0;padding:0;background:${C.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escape(preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.paper}" style="background:${C.paper}">
  <tr><td class="shell" align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
      <tr><td style="padding:0 4px 18px">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="padding-right:12px"><img src="${SITE}/icons/app-icon-192.png" width="44" height="44" alt="Aurevo" style="display:block;border:0;border-radius:10px"></td>
          <td><span class="ink" style="font:600 26px/1 ${SERIF};color:${C.ink}">Aurevo</span></td>
        </tr></table>
      </td></tr>
      <tr><td class="card inner" style="background:${C.card};border:1px solid ${C.line};border-radius:12px;padding:32px 32px 24px">
        <h1 class="ink" style="margin:0 0 16px;font:600 30px/1.15 ${SERIF};color:${C.ink}">${title}</h1>
        ${body}
      </td></tr>
      <tr><td style="padding:20px 8px 0">
        <p class="muted" style="margin:0 0 6px;font:13px/1.5 ${SANS};color:${C.muted}">${reason}</p>
        <p class="muted" style="margin:0;font:italic 14px/1.5 ${SERIF};color:${C.muted}">Aurevo · Sua vida com mais clareza.</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
`;

const link = (type) => `${SITE}/confirmar?token_hash={{ .TokenHash }}&amp;type=${type}`;
const reasonFor = "Você recebeu este e-mail porque o endereço {{ .Email }} foi usado na Aurevo.";
/** O que dizer a quem não pediu. */
const ignore = (text) => paragraph(text, true);

export const templates = {
  "confirmacao-cadastro": {
    subject: "Confirme seu e-mail na Aurevo",
    supabase: "Confirm signup",
    variables: ["{{ .TokenHash }}", "{{ .Email }}"],
    html: layout({
      title: "Falta só um passo",
      preheader: "Confirme seu e-mail para começar a usar a Aurevo.",
      reason: reasonFor,
      body: [
        paragraph("Obrigado por criar a sua conta. Confirme o seu e-mail para ativá-la e começar a organizar o seu dia."),
        button(link("signup"), "Confirmar meu e-mail"),
        fallback(link("signup")),
        ignore("Se você não criou uma conta na Aurevo, pode ignorar este e-mail. Nada será feito."),
      ].join("\n"),
    }),
  },
  "convite": {
    subject: "Você foi convidado para a Aurevo",
    supabase: "Invite user",
    variables: ["{{ .TokenHash }}", "{{ .Email }}"],
    html: layout({
      title: "Você foi convidado",
      preheader: "Ative a sua conta na Aurevo.",
      reason: reasonFor,
      body: [
        paragraph("Alguém convidou você para a Aurevo, um lugar para tarefas, hábitos, dinheiro, treinos e agenda. Ative a sua conta para começar."),
        button(link("invite"), "Ativar minha conta"),
        fallback(link("invite")),
        ignore("Se você não esperava este convite, pode ignorar este e-mail."),
      ].join("\n"),
    }),
  },
  "link-magico": {
    subject: "Seu acesso à Aurevo",
    supabase: "Magic Link",
    variables: ["{{ .TokenHash }}", "{{ .Token }}", "{{ .Email }}"],
    html: layout({
      title: "Entre na Aurevo",
      preheader: "Toque no botão para entrar, sem digitar a senha.",
      reason: reasonFor,
      body: [
        paragraph("Toque no botão para entrar na sua conta, sem digitar a senha. O link vale por 1 hora e só funciona uma vez."),
        button(link("magiclink"), "Entrar agora"),
        paragraph("Prefere digitar? Use este código na tela de entrada:", true),
        code("{{ .Token }}"),
        fallback(link("magiclink")),
        ignore("Se não foi você quem pediu, pode ignorar este e-mail. Ninguém entra na sua conta sem o link ou o código."),
      ].join("\n"),
    }),
  },
  "redefinir-senha": {
    subject: "Crie uma senha nova na Aurevo",
    supabase: "Reset password",
    variables: ["{{ .TokenHash }}", "{{ .Email }}"],
    html: layout({
      title: "Crie uma senha nova",
      preheader: "Use o link para escolher uma senha nova. Ele vale por 1 hora.",
      reason: reasonFor,
      body: [
        paragraph("Recebemos um pedido para criar uma senha nova para a sua conta. O link vale por 1 hora e só funciona uma vez."),
        button(link("recovery"), "Escolher a senha nova"),
        fallback(link("recovery")),
        ignore("Se não foi você, ignore este e-mail: a sua senha continua a mesma. Se isso se repetir, troque a senha da sua conta de e-mail."),
      ].join("\n"),
    }),
  },
  "troca-email": {
    subject: "Confirme o novo e-mail da sua conta Aurevo",
    supabase: "Change email address",
    variables: ["{{ .TokenHash }}", "{{ .Email }}", "{{ .NewEmail }}"],
    html: layout({
      title: "Confirme o novo e-mail",
      preheader: "Alguém pediu para trocar o e-mail da sua conta Aurevo.",
      reason: "Você recebeu este e-mail porque o endereço {{ .Email }} está ligado a uma conta da Aurevo.",
      body: [
        paragraph("Foi pedido para trocar o e-mail da sua conta de <strong>{{ .Email }}</strong> para <strong>{{ .NewEmail }}</strong>. Confirme para concluir a troca."),
        button(link("email_change"), "Confirmar o novo e-mail"),
        fallback(link("email_change")),
        ignore("Se não foi você, não toque no botão e troque a senha da sua conta. Sem a confirmação, nada muda."),
      ].join("\n"),
    }),
  },
  "reautenticacao": {
    subject: "Seu código de confirmação da Aurevo",
    supabase: "Reauthentication",
    variables: ["{{ .Token }}", "{{ .Email }}"],
    html: layout({
      title: "Seu código de confirmação",
      preheader: "Use este código para confirmar que é você.",
      reason: reasonFor,
      body: [
        paragraph("Para uma ação importante na sua conta, confirmamos que é você. Digite este código na Aurevo:"),
        code("{{ .Token }}"),
        paragraph("O código vale por pouco tempo e só funciona uma vez.", true),
        ignore("Se não foi você, ignore este e-mail e troque a senha da sua conta. Nunca passe este código a ninguém."),
      ].join("\n"),
    }),
  },
};

// Só roda ao ser chamado direto, não quando os testes importam este arquivo.
if (import.meta.url === new URL(process.argv[1], "file://").href || process.argv[1]?.endsWith("gerar-emails.mjs")) {
  const dir = new URL("./", import.meta.url);
  for (const [name, { html }] of Object.entries(templates)) writeFileSync(new URL(`${name}.html`, dir), html);
  console.log(`${Object.keys(templates).length} modelos gerados`);
}
