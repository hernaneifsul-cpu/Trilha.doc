import { ParteChecklist, Prisma } from "@prisma/client";
import { db } from "../db";
import { TIPOS_PADRAO } from "../domain/checklistPadrao";
import { AppError } from "../errors";
import { checklistRepository as repo } from "../repositories/checklistRepository";

type U = NonNullable<Express.Request["user"]>;
type DadosItem = { nome: string; etapa: number; parte: ParteChecklist; obrigatorio: boolean; validadeDias?: number | null };

// Violação de unicidade do banco vira conflito (409) com mensagem clara.
const conflito = (e: unknown, mensagem: string) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" ? new AppError(409, mensagem) : e;

async function detalhe(u: U, id: string) {
  const t = await repo.buscarTipo(u.imobiliariaId, id);
  if (!t) throw new AppError(404, "Tipo de negociação não encontrado");
  return {
    id: t.id, nome: t.nome, ativo: t.ativo, padrao: !!t.chavePadrao,
    itens: t.itens.map((i) => ({ id: i.id, etapa: i.etapa, parte: i.parte, nome: i.nome, obrigatorio: i.obrigatorio, validadeDias: i.validadeDias, ativo: i.ativo })),
  };
}

// As alterações valem só para negociações novas: a negociação copia o checklist ao ser criada.
export const checklistService = {
  async listarTipos(u: U) {
    const tipos = await repo.listarTipos(u.imobiliariaId);
    return tipos.map((t) => ({ id: t.id, nome: t.nome, ativo: t.ativo, padrao: !!t.chavePadrao, totalItens: t._count.itens }));
  },

  detalhe,

  // O tipo novo nasce como cópia (só dos itens ativos) de um tipo da própria imobiliária.
  async criarTipo(u: U, d: { nome: string; copiarDeId: string }) {
    const origem = await repo.buscarTipo(u.imobiliariaId, d.copiarDeId);
    if (!origem) throw new AppError(400, "Escolha um tipo existente para copiar");
    try {
      const novo = await db.$transaction(async (tx) => {
        const t = await tx.tipoNegocio.create({ data: { imobiliariaId: u.imobiliariaId, nome: d.nome } });
        await tx.modeloItem.createMany({
          data: origem.itens.filter((i) => i.ativo).map((i) => ({ tipoId: t.id, etapa: i.etapa, parte: i.parte, nome: i.nome, obrigatorio: i.obrigatorio, validadeDias: i.validadeDias })),
        });
        return t;
      });
      return detalhe(u, novo.id);
    } catch (e) { throw conflito(e, "Já existe um tipo com este nome"); }
  },

  async atualizarTipo(u: U, id: string, d: { nome?: string; ativo?: boolean }) {
    const tipo = await repo.buscarTipo(u.imobiliariaId, id);
    if (!tipo) throw new AppError(404, "Tipo de negociação não encontrado");
    if (d.ativo === false && tipo.ativo) {
      const ativos = await db.tipoNegocio.count({ where: { imobiliariaId: u.imobiliariaId, ativo: true } });
      if (ativos <= 1) throw new AppError(409, "A imobiliária precisa manter ao menos um tipo ativo");
    }
    try {
      await db.tipoNegocio.update({ where: { id }, data: { ...(d.nome !== undefined ? { nome: d.nome } : {}), ...(d.ativo !== undefined ? { ativo: d.ativo } : {}) } });
    } catch (e) { throw conflito(e, "Já existe um tipo com este nome"); }
    return detalhe(u, id);
  },

  async adicionarItem(u: U, tipoId: string, d: DadosItem) {
    if (!(await repo.buscarTipo(u.imobiliariaId, tipoId))) throw new AppError(404, "Tipo de negociação não encontrado");
    try {
      await db.modeloItem.create({ data: { tipoId, nome: d.nome, etapa: d.etapa, parte: d.parte, obrigatorio: d.obrigatorio, validadeDias: d.validadeDias ?? null } });
    } catch (e) { throw conflito(e, "Este documento já existe nesta etapa e parte"); }
    return detalhe(u, tipoId);
  },

  async atualizarItem(u: U, itemId: string, d: Partial<DadosItem> & { ativo?: boolean }) {
    const item = await repo.buscarItem(u.imobiliariaId, itemId);
    if (!item) throw new AppError(404, "Documento do checklist não encontrado");
    try {
      await db.modeloItem.update({ where: { id: itemId }, data: d });
    } catch (e) { throw conflito(e, "Este documento já existe nesta etapa e parte"); }
    return detalhe(u, item.tipoId);
  },

  // Volta o checklist de um tipo de fábrica ao padrão: reativa e corrige os itens de fábrica
  // e desativa (sem apagar) o que foi acrescentado depois.
  async restaurarPadrao(u: U, tipoId: string) {
    const tipo = await repo.buscarTipo(u.imobiliariaId, tipoId);
    if (!tipo) throw new AppError(404, "Tipo de negociação não encontrado");
    const padrao = TIPOS_PADRAO.find((p) => p.chave === tipo.chavePadrao);
    if (!padrao) throw new AppError(409, "Só os tipos de fábrica têm um padrão para restaurar");
    await db.$transaction(async (tx) => {
      for (const [etapa, parte, nome, obrigatorio, validadeDias] of padrao.itens)
        await tx.modeloItem.upsert({
          where: { tipoId_etapa_parte_nome: { tipoId, etapa, parte, nome } },
          update: { obrigatorio, validadeDias, ativo: true },
          create: { tipoId, etapa, parte, nome, obrigatorio, validadeDias },
        });
      await tx.modeloItem.updateMany({
        where: { tipoId, NOT: { OR: padrao.itens.map(([etapa, parte, nome]) => ({ etapa, parte, nome })) } },
        data: { ativo: false },
      });
    });
    return detalhe(u, tipoId);
  },
};
