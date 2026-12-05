// Identifica o tipo pelo conteúdo (não confia no que o navegador declara).
export function detectarTipo(b: Buffer): { mime: string; ext: string } | null {
  if (b.length > 4 && b.subarray(0, 4).toString("latin1") === "%PDF") return { mime: "application/pdf", ext: ".pdf" };
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: ".jpg" };
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: ".png" };
  return null;
}
