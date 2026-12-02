// Gera os ícones, o favicon e a imagem de compartilhamento a partir do desenho da marca.
// Não faz parte do build do site: rode à mão quando a marca mudar.
//   node docs/design/assets/gerar-icones.mjs
// Precisa do playwright-core (já usado nos testes) e do Microsoft Edge instalado.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url);
const { chromium } = require("playwright-core");

const ROOT = new URL("../../../apps/web/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const NAVY = "#1b2430"; // --brand-deep
const PAPER = "#f3eee2"; // --surface-100
const SUN = "#f2d45c"; // --aura
const BLUE = "#2747a8"; // --brand

/** O símbolo: um "a" de uma perna só, um anel com a haste e um ponto de marca-texto. Centro em (32, 32). */
const mark = (ring = PAPER) => `
  <g transform="translate(2.5 -4)">
    <circle cx="26" cy="36" r="15" stroke="${ring}" stroke-width="7"/>
    <path d="M48 21v30" stroke="${ring}" stroke-width="7" stroke-linecap="round"/>
    <circle cx="26" cy="36" r="5.5" fill="${SUN}"/>
  </g>`;

/** O símbolo no meio de um quadrado de 100 por 100, na escala dada. */
const centered = (scale) =>
  `<g transform="translate(50 50) scale(${scale}) translate(-32 -32)" fill="none">${mark()}</g>`;

/** Ícone comum: cantos arredondados. */
const iconAny = (size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="${NAVY}"/>${centered(1.3)}</svg>`;
/** Ícone mascarável: sem cantos, símbolo dentro dos 80% centrais que o sistema nunca corta. */
const iconMaskable = (size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><rect width="100" height="100" fill="${NAVY}"/>${centered(1.15)}</svg>`;
/** iOS arredonda sozinho: quadrado inteiro. */
const iconSquare = (size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><rect width="100" height="100" fill="${NAVY}"/>${centered(1.3)}</svg>`;

/** O favicon vetorial: legível em 16 px, cantos menos arredondados. */
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><title>Aurevo</title><rect width="100" height="100" rx="20" fill="${NAVY}"/><g transform="translate(50 50) scale(1.4) translate(-32 -32)" fill="none">${mark()}</g></svg>\n`;

const og = `<!doctype html><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@500;600&family=Newsreader:ital,opsz,wght@0,6..72,600;1,6..72,500&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0}
  body{width:1200px;height:630px;background:${PAPER} radial-gradient(#cbbfa4 1.4px,transparent 1.6px) 0 0/28px 28px;position:relative;overflow:hidden;font-family:"IBM Plex Sans",sans-serif;color:${NAVY}}
  .text{position:absolute;left:84px;top:118px;width:700px}
  h1{font-family:Newsreader,Georgia,serif;font-weight:600;font-size:150px;line-height:1;letter-spacing:-3px}
  .tag{font-family:Newsreader,Georgia,serif;font-style:italic;font-weight:500;font-size:56px;color:${BLUE};margin-top:14px}
  .chips{margin-top:44px;display:flex;flex-wrap:wrap;gap:12px 14px;width:640px}
  .chips span{font-weight:600;font-size:28px;padding:6px 18px;background:${SUN};border-radius:6px;transform:rotate(-1deg)}
  .chips span:nth-child(even){transform:rotate(1deg)}
  .note{position:absolute;right:92px;top:140px;width:330px;height:330px;border-radius:72px;background:${NAVY};transform:rotate(5deg);box-shadow:0 30px 60px rgba(27,36,48,.28),0 4px 0 rgba(0,0,0,.2)}
  .note svg{width:100%;height:100%}
  .rule{position:absolute;left:0;right:0;bottom:0;height:14px;background:${NAVY}}
</style>
<div class="text"><h1>Aurevo</h1><p class="tag">Sua vida com mais clareza.</p>
<div class="chips"><span>Tarefas</span><span>Hábitos</span><span>Dinheiro</span><span>Treinos</span><span>Agenda</span></div></div>
<div class="note"><svg viewBox="0 0 100 100">${centered(0.9)}</svg></div><div class="rule"></div>`;

/** Um arquivo .ico com PNGs dentro: aceito por todos os navegadores atuais. */
function ico(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, at);
    header.writeUInt8(size >= 256 ? 0 : size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map((p) => p.data)]);
}

const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  /** Desenha o SVG num fundo transparente e devolve o PNG. */
  const render = async (svg, size) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`);
    return page.screenshot({ type: "png", omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  };
  mkdirSync(ROOT + "public/icons", { recursive: true });
  const out = (path, data) => writeFileSync(ROOT + path, data);

  out("src/app/icon.svg", faviconSvg);
  out("src/app/apple-icon.png", await render(iconSquare(180), 180));
  out("public/icons/app-icon-192.png", await render(iconAny(192), 192));
  out("public/icons/app-icon-512.png", await render(iconAny(512), 512));
  out("public/icons/app-icon-maskable-512.png", await render(iconMaskable(512), 512));
  const sizes = [16, 32, 48];
  out("src/app/favicon.ico", ico(await Promise.all(sizes.map(async (size) => ({ size, data: await render(faviconSvg.replace("<svg ", `<svg width="${size}" height="${size}" `), size) })))));

  await page.setViewportSize({ width: 1200, height: 630 });
  await page.setContent(og, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  out("public/og-aurevo.png", await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: 1200, height: 630 } }));
  console.log("ícones, favicon e imagem de compartilhamento gerados");
} finally {
  await browser.close();
}
