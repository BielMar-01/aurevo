// Código de 6 números do aplicativo de verificação (RFC 6238), para os testes.
import { createHmac } from "node:crypto";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32(text) {
  let bits = "";
  for (const char of text.replace(/[\s=]/g, "").toUpperCase()) bits += ALPHABET.indexOf(char).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function totp(secret, at = Date.now(), step = 30, digits = 6) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / step)));
  const hmac = createHmac("sha1", base32(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const code = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(code % 10 ** digits).padStart(digits, "0");
}

/** Liga a verificação em duas etapas pela tela de Segurança e devolve o segredo. */
export async function enrollTotp(page, APP) {
  await page.goto(`${APP}/configuracoes/seguranca`);
  await page.getByRole("button", { name: "Ligar", exact: true }).click();
  const secretEl = page.locator("span.select-all");
  await secretEl.waitFor();
  const secret = (await secretEl.innerText()).trim();
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.getByLabel("Código de 6 números").fill(totp(secret));
    await page.getByRole("button", { name: "Confirmar e ligar" }).click();
    const ok = await page.getByText("Verificação em duas etapas ligada.").waitFor({ timeout: 8000 }).then(() => true, () => false);
    if (ok) return secret;
    await page.waitForTimeout(1500);
  }
  throw new Error("não consegui ligar a verificação em duas etapas");
}

/** Digita o código na tela de verificação do login. */
export async function verifyTotp(page, secret) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.getByLabel("Código", { exact: true }).fill(totp(secret));
    await page.getByRole("button", { name: "Verificar" }).click();
    const left = await page.waitForURL((url) => url.pathname !== "/verificar", { timeout: 8000 }).then(() => true, () => false);
    if (left) return;
    await page.waitForTimeout(1500);
  }
  throw new Error("não consegui verificar o código");
}
