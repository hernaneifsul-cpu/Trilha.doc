// Regra de prazo isolada e pura (sem banco): fácil de testar.
export type Situacao = "EM_DIA" | "ATENCAO" | "VENCIDO";
const DIA = 86_400_000;
const RANK: Record<Situacao, number> = { EM_DIA: 1, ATENCAO: 2, VENCIDO: 3 };

type ItemPrazo = { validadeDias: number | null; dataEmissao: Date | null };

// O documento vale até a data de vencimento (inclusive). Vence hoje = ATENCAO.
export function situacaoPrazo(item: ItemPrazo, alertaDias: number, hoje = new Date()) {
  if (!item.validadeDias || !item.dataEmissao) return { vencimento: null, diasRestantes: null, situacao: null as Situacao | null };
  const vencimento = new Date(item.dataEmissao.getTime() + item.validadeDias * DIA);
  const hojeUtc = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const diasRestantes = Math.round((vencimento.getTime() - hojeUtc) / DIA);
  const situacao: Situacao = diasRestantes < 0 ? "VENCIDO" : diasRestantes <= alertaDias ? "ATENCAO" : "EM_DIA";
  return { vencimento, diasRestantes, situacao };
}

export function piorSituacao(lista: (Situacao | null)[]): Situacao | null {
  return lista.reduce<Situacao | null>((pior, s) => (s && (!pior || RANK[s] > RANK[pior]) ? s : pior), null);
}
