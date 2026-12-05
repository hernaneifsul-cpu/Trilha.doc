import { db } from "../db";

export const checklistRepository = {
  listarTipos: (imobiliariaId: string) =>
    db.tipoNegocio.findMany({
      where: { imobiliariaId },
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
      include: { _count: { select: { itens: { where: { ativo: true } } } } },
    }),

  // Sempre filtrado pela imobiliária: o gestor nunca alcança o tipo de outra.
  buscarTipo: (imobiliariaId: string, id: string) =>
    db.tipoNegocio.findFirst({
      where: { id, imobiliariaId },
      include: { itens: { orderBy: [{ etapa: "asc" }, { parte: "asc" }, { nome: "asc" }] } },
    }),

  buscarItem: (imobiliariaId: string, itemId: string) =>
    db.modeloItem.findFirst({ where: { id: itemId, tipo: { imobiliariaId } } }),
};
