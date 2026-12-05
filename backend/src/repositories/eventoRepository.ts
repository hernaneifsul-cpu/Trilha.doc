import { Prisma, TipoEvento } from "@prisma/client";
import { db } from "../db";

type Db = Prisma.TransactionClient | typeof db;

export const eventoRepository = {
  // Sempre chamado dentro da transação da ação: sem ação, sem evento.
  registrar: (tx: Db, d: { negociacaoId: string; usuarioId: string; tipo: TipoEvento; descricao: string; dados?: Prisma.InputJsonValue }) =>
    tx.eventoHistorico.create({ data: d }),
  listar: (negociacaoId: string) =>
    db.eventoHistorico.findMany({
      where: { negociacaoId },
      orderBy: { criadoEm: "desc" },
      include: { usuario: { select: { nome: true, ativo: true } } },
    }),
};
