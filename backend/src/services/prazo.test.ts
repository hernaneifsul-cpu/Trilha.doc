import { describe, expect, it } from "vitest";
import { piorSituacao, situacaoPrazo } from "./prazo";

const DIA = 86_400_000;
const HOJE = new Date(2026, 9, 3, 15, 30); // 3 out 2026, à tarde
const hojeUtc = Date.UTC(2026, 9, 3);
// Emissão tal que o documento (validade 30 dias) vence daqui a `n` dias.
const venceEm = (n: number, validadeDias = 30) => ({ validadeDias, dataEmissao: new Date(hojeUtc + (n - validadeDias) * DIA) });

describe("situacaoPrazo", () => {
  it("sem validade ou sem data de emissão não há alerta", () => {
    expect(situacaoPrazo({ validadeDias: null, dataEmissao: new Date() }, 7, HOJE).situacao).toBeNull();
    expect(situacaoPrazo({ validadeDias: 30, dataEmissao: null }, 7, HOJE).situacao).toBeNull();
  });
  it("longe do vencimento está em dia", () => {
    const r = situacaoPrazo(venceEm(40), 7, HOJE);
    expect(r.situacao).toBe("EM_DIA");
    expect(r.diasRestantes).toBe(40);
  });
  it("o limite do alerta é inclusivo: 7 dias = atenção, 8 dias = em dia", () => {
    expect(situacaoPrazo(venceEm(7), 7, HOJE).situacao).toBe("ATENCAO");
    expect(situacaoPrazo(venceEm(8), 7, HOJE).situacao).toBe("EM_DIA");
  });
  it("vence hoje ainda vale (atenção); ontem já venceu", () => {
    expect(situacaoPrazo(venceEm(0), 7, HOJE).situacao).toBe("ATENCAO");
    const ontem = situacaoPrazo(venceEm(-1), 7, HOJE);
    expect(ontem.situacao).toBe("VENCIDO");
    expect(ontem.diasRestantes).toBe(-1);
  });
  it("respeita o limite de alerta configurado", () => {
    expect(situacaoPrazo(venceEm(10), 14, HOJE).situacao).toBe("ATENCAO");
    expect(situacaoPrazo(venceEm(10), 3, HOJE).situacao).toBe("EM_DIA");
  });
  it("calcula o vencimento somando a validade à emissão", () => {
    const emissao = new Date(Date.UTC(2026, 8, 1));
    expect(situacaoPrazo({ validadeDias: 30, dataEmissao: emissao }, 7, HOJE).vencimento?.toISOString().slice(0, 10)).toBe("2026-10-01");
  });
});

describe("piorSituacao", () => {
  it("devolve a mais grave", () => {
    expect(piorSituacao(["EM_DIA", "VENCIDO", "ATENCAO"])).toBe("VENCIDO");
    expect(piorSituacao(["EM_DIA", "ATENCAO"])).toBe("ATENCAO");
    expect(piorSituacao(["EM_DIA"])).toBe("EM_DIA");
  });
  it("ignora itens sem prazo e devolve null se não houver nenhum", () => {
    expect(piorSituacao([null, "ATENCAO", null])).toBe("ATENCAO");
    expect(piorSituacao([null, null])).toBeNull();
    expect(piorSituacao([])).toBeNull();
  });
});
