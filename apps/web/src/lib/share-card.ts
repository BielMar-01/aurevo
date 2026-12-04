import { cardText, SHARE_FORMATS, type ShareCard, type ShareFormat } from "@aurevo/core";

/** As cores do papel e da tinta da marca, fixas: a imagem sai igual em qualquer tema do aparelho. */
const PAPER = "#f3eee2";
const INK = "#1b2430";
const MUTED = "#4a5265";
const BRAND = "#2747a8";
const AURA = "#f2d45c";
const DOT = "#cbbfa4";

function fontFamilies() {
  const style = getComputedStyle(document.body);
  const display = style.getPropertyValue("--font-newsreader").trim() || "Georgia, serif";
  const text = style.getPropertyValue("--font-plex").trim() || "system-ui, sans-serif";
  return { display, text };
}

function wrap(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Desenha o cartão no canvas, no tamanho do formato escolhido. */
export async function drawShareCard(canvas: HTMLCanvasElement, card: ShareCard, format: ShareFormat) {
  const { width, height } = SHARE_FORMATS[format];
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;
  const { display, text: body } = fontFamilies();
  // O navegador só baixa a fonte quando alguém a usa; no canvas, é preciso pedir.
  await Promise.all([document.fonts.load(`600 64px ${display}`), document.fonts.load(`400 40px ${body}`)]).catch(() => {});
  await document.fonts.ready.catch(() => {});
  const wide = format === "wide";
  const unit = wide ? 0.55 : 1;
  const pad = Math.round(88 * (wide ? 0.7 : 1));
  const data = cardText(card);

  context.fillStyle = PAPER;
  context.fillRect(0, 0, width, height);
  // Papel pontilhado.
  context.fillStyle = DOT;
  const step = Math.round(48 * (wide ? 0.7 : 1));
  for (let x = step; x < width; x += step) for (let y = step; y < height; y += step) context.fillRect(x, y, 3, 3);

  // O conteúdo é medido antes de desenhar, para ficar centralizado entre o topo e o rodapé.
  const s = wide ? 0.7 : 1;
  const headSize = Math.round((card.kind === "goal" ? 200 : 380) * unit);
  const eyebrowSize = Math.round(34 * (wide ? 0.8 : 1));
  const labelSize = Math.round(64 * s);
  const labelLine = Math.round(76 * s);
  const bodySize = Math.round(46 * s);
  const bodyLine = Math.round(64 * s);
  context.font = `600 ${labelSize}px ${display}`;
  const labelLines = wrap(context, data.label, width - pad * 2);
  context.font = `400 ${bodySize}px ${body}`;
  const bodyLines = data.lines.flatMap((line) => wrap(context, line, width - pad * 2));
  const headTop = eyebrowSize + 36;
  const headBase = headTop + headSize * 0.82;
  const labelStart = headBase + Math.round(90 * s);
  const contentEnd = labelStart + labelLines.length * labelLine + (bodyLines.length ? 24 + bodyLines.length * bodyLine : 0);
  const footer = Math.round(160 * (wide ? 0.75 : 1));
  const free = height - pad - footer - contentEnd;
  const shift = Math.max(pad, pad + free / 2 - (wide ? 0 : 40));
  context.textBaseline = "alphabetic";

  context.fillStyle = INK;
  context.font = `600 ${eyebrowSize}px ${body}`;
  context.fillText(data.eyebrow.toUpperCase(), pad, shift + eyebrowSize);

  // Marca-texto atrás do destaque.
  context.font = `600 ${headSize}px ${display}`;
  const headWidth = context.measureText(data.headline).width;
  context.fillStyle = AURA;
  context.fillRect(pad - 12, shift + headBase - headSize * 0.42, Math.min(headWidth + 24, width - pad * 2), headSize * 0.34);
  context.fillStyle = INK;
  context.fillText(data.headline, pad, shift + headBase);

  context.fillStyle = BRAND;
  context.font = `600 ${labelSize}px ${display}`;
  let y = shift + labelStart;
  for (const line of labelLines) {
    context.fillText(line, pad, y);
    y += labelLine;
  }

  context.fillStyle = MUTED;
  context.font = `400 ${bodySize}px ${body}`;
  y += 24 - 0;
  for (const line of bodyLines) {
    context.fillText(line, pad, y);
    y += bodyLine;
  }

  // Rodapé: símbolo da marca, nome e endereço.
  const base = height - pad;
  const size = Math.round(76 * (wide ? 0.75 : 1));
  const cx = pad + size * 0.45;
  const cy = base - size * 0.4;
  context.strokeStyle = BRAND;
  context.lineCap = "round";
  context.lineWidth = size * 0.11;
  context.beginPath();
  context.arc(cx, cy, size * 0.28, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.moveTo(cx + size * 0.45, cy - size * 0.27);
  context.lineTo(cx + size * 0.45, cy + size * 0.27);
  context.stroke();
  context.fillStyle = AURA;
  context.beginPath();
  context.arc(cx, cy, size * 0.1, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = INK;
  context.font = `600 ${Math.round(48 * (wide ? 0.75 : 1))}px ${display}`;
  context.fillText("Aurevo", pad + size * 1.15, base - size * 0.2);
  context.fillStyle = MUTED;
  context.font = `400 ${Math.round(30 * (wide ? 0.8 : 1))}px ${body}`;
  const address = location.host;
  context.textAlign = "right";
  context.fillText(address, width - pad, base - size * 0.2);
  context.textAlign = "left";
}

export function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
