import { Prisma } from "@prisma/client";
import { db } from "../db";

type U = NonNullable<Express.Request["user"]>;

// Único ponto que define quem enxerga o quê: corretor só as suas, gestor todas da imobiliária.
export const escopo = (u: U): Prisma.NegociacaoWhereInput => ({
  imobiliariaId: u.imobiliariaId,
  ...(u.papel === "CORRETOR" ? { responsavelId: u.id } : {}),
});

export const negociacaoRepository = {
  listar: (u: U, where: Prisma.NegociacaoWhereInput) =>
    db.negociacao.findMany({
      where: { ...escopo(u), ...where },
      orderBy: { atualizadoEm: "desc" },
      include: {
        imovel: true,
        tipo: { select: { id: true, nome: true } },
        responsavel: { select: { id: true, nome: true } },
        partes: { include: { pessoa: { select: { nome: true } } } },
        itens: { select: { etapa: true, obrigatorio: true, status: true, validadeDias: true, dataEmissao: true } },
      },
    }),

  buscarDetalhe: (u: U, id: string) =>
    db.negociacao.findFirst({
      where: { id, ...escopo(u) },
      include: {
        imovel: true,
        tipo: { select: { id: true, nome: true } },
        responsavel: { select: { id: true, nome: true } },
        partes: { include: { pessoa: true } },
        etapas: { orderBy: { iniciadaEm: "asc" } },
        itens: {
          orderBy: [{ etapa: "asc" }, { parte: "asc" }, { nome: "asc" }],
          include: {
            // Nunca expõe o caminho interno do arquivo.
            arquivos: {
              orderBy: { enviadoEm: "desc" },
              select: { id: true, nomeOriginal: true, mimeType: true, tamanhoBytes: true, enviadoEm: true, enviadoPor: { select: { nome: true } } },
            },
          },
        },
      },
    }),

  buscarParaAcao: (u: U, id: string) =>
    db.negociacao.findFirst({
      where: { id, ...escopo(u) },
      include: { itens: { select: { etapa: true, obrigatorio: true, status: true } }, responsavel: { select: { nome: true } } },
    }),
};
