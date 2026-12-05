import { Prisma } from "@prisma/client";
import { db } from "../db";
import { TIPOS_PADRAO } from "../domain/checklistPadrao";

export const tipoRepository = {
  listarAtivos: (imobiliariaId: string) =>
    db.tipoNegocio.findMany({
      where: { imobiliariaId, ativo: true },
      orderBy: { nome: "asc" },
      include: { _count: { select: { itens: { where: { ativo: true } } } } },
    }),
};

// Copia os tipos e checklists de fábrica para uma imobiliária nova.
export async function criarTiposPadrao(tx: Prisma.TransactionClient, imobiliariaId: string) {
  for (const t of TIPOS_PADRAO) {
    const tipo = await tx.tipoNegocio.create({ data: { imobiliariaId, nome: t.nome, chavePadrao: t.chave } });
    await tx.modeloItem.createMany({
      data: t.itens.map(([etapa, parte, nome, obrigatorio, validadeDias]) => ({ tipoId: tipo.id, etapa, parte, nome, obrigatorio, validadeDias })),
    });
  }
}
