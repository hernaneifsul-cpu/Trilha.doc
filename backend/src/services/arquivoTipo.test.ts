import { describe, expect, it } from "vitest";
import { detectarTipo } from "./arquivoTipo";

describe("detectarTipo (pelo conteúdo, não pelo nome)", () => {
  it("reconhece PDF, JPEG e PNG", () => {
    expect(detectarTipo(Buffer.from("%PDF-1.7\n"))?.mime).toBe("application/pdf");
    expect(detectarTipo(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))?.mime).toBe("image/jpeg");
    expect(detectarTipo(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))?.mime).toBe("image/png");
  });
  it("recusa texto, executáveis e arquivos vazios ou curtos demais", () => {
    expect(detectarTipo(Buffer.from("isto nao e um pdf"))).toBeNull();
    expect(detectarTipo(Buffer.from("MZ\x90\x00\x03"))).toBeNull();
    expect(detectarTipo(Buffer.alloc(0))).toBeNull();
    expect(detectarTipo(Buffer.from("%PD"))).toBeNull();
  });
});
