import { db } from "../db";

export const painelRepository = {
  // Documentos hoje dispensados, por responsável atual (em qualquer situação da negociação).
  async dispensasPorResponsavel(imobiliariaId: string) {
    const itens = await db.negociacaoItem.findMany({
      where: { status: "DISPENSADO", negociacao: { imobiliariaId } },
      select: { negociacao: { select: { responsavelId: true } } },
    });
    const total: Record<string, number> = {};
    for (const i of itens) total[i.negociacao.responsavelId] = (total[i.negociacao.responsavelId] ?? 0) + 1;
    return total;
  },

  // Negociações ativas da imobiliária, com só os itens que têm prazo em andamento
  // (documentos enviados ou aprovados e com data de emissão).
  negociacoesAtivas: (imobiliariaId: string) =>
    db.negociacao.findMany({
      where: { imobiliariaId, status: "EM_ANDAMENTO" },
      include: {
        imovel: { select: { endereco: true } },
        responsavel: { select: { id: true, nome: true } },
        itens: {
          where: { dataEmissao: { not: null }, status: { in: ["ENVIADO", "APROVADO"] } },
          select: { id: true, nome: true, validadeDias: true, dataEmissao: true, status: true },
        },
      },
    }),
};
