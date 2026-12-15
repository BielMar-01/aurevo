/**
 * Recorta no quadrado e reduz no próprio aparelho. Desenhar de novo também tira da foto os
 * dados escondidos, como o lugar onde foi tirada.
 */
export async function shrinkPhoto(file: File, size = 512): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(side, size);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) / 2,
    side,
    side,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("canvas"))), "image/jpeg", 0.82),
  );
}

/** Tamanho máximo aceito pelo servidor para uma foto (e pelo armazenamento). */
const MAX_BYTES = 300 * 1024;

/**
 * Reduz uma foto mantendo a proporção (sem cortar), para caber em 300 KB: serve para a foto de uma
 * postura ou de um aparelho, em que o enquadramento importa. Desenhar de novo também tira da foto
 * os dados escondidos, como o lugar onde foi tirada.
 */
export async function shrinkPhotoFit(file: File, longest = 900): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, longest / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const encode = (quality: number) =>
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("canvas"))), "image/jpeg", quality),
    );
  // Foto cheia de detalhe pode passar do limite na primeira: baixa a qualidade até caber.
  for (const quality of [0.82, 0.7, 0.58, 0.45]) {
    const blob = await encode(quality);
    if (blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("too_large");
}
