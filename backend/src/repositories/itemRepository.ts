import { db } from "../db";

export const itemRepository = {
  // O item precisa pertencer à negociação da URL: impede acessar itens de outra negociação.
  buscar: (negociacaoId: string, itemId: string) =>
    db.negociacaoItem.findFirst({ where: { id: itemId, negociacaoId } }),
  buscarArquivo: (negociacaoId: string, itemId: string, arquivoId: string) =>
    db.arquivo.findFirst({ where: { id: arquivoId, itemId, item: { negociacaoId } } }),
};
