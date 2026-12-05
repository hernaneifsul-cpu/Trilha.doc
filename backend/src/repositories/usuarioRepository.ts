import { PapelUsuario } from "@prisma/client";
import { db } from "../db";
import { criarTiposPadrao } from "./tipoRepository";

export const usuarioRepository = {
  findByEmail: (email: string) => db.usuario.findUnique({ where: { email } }),
  findById: (id: string) => db.usuario.findUnique({ where: { id } }),
  // Sempre filtrado por imobiliária: um gestor nunca lista outra equipe.
  listarPorImobiliaria: (imobiliariaId: string) =>
    db.usuario.findMany({ where: { imobiliariaId }, orderBy: { nome: "asc" } }),
  atualizarAtivo: (id: string, ativo: boolean) => db.usuario.update({ where: { id }, data: { ativo } }),
  // Negociações em andamento por responsável (base da regra "não desativa com negociação aberta").
  async contarNegociacoesAtivas(imobiliariaId: string) {
    const r = await db.negociacao.groupBy({ by: ["responsavelId"], where: { imobiliariaId, status: "EM_ANDAMENTO" }, _count: { _all: true } });
    return Object.fromEntries(r.map((x) => [x.responsavelId, x._count._all])) as Record<string, number>;
  },
  criar: (d: { imobiliariaId: string; nome: string; email: string; senhaHash: string; papel: PapelUsuario; trocarSenha: boolean }) =>
    db.usuario.create({ data: d }),
  atualizarSenha: (id: string, senhaHash: string) =>
    db.usuario.update({ where: { id }, data: { senhaHash, trocarSenha: false } }),
  // Cadastro inicial: imobiliária e gestor na mesma operação (atômico).
  // Imobiliária, gestor e os tipos de negociação de fábrica, tudo na mesma transação.
  criarImobiliariaComGestor: (d: { imobiliaria: string; nome: string; email: string; senhaHash: string }) =>
    db.$transaction(async (tx) => {
      const imob = await tx.imobiliaria.create({
        data: {
          nome: d.imobiliaria,
          usuarios: { create: { nome: d.nome, email: d.email, senhaHash: d.senhaHash, papel: "GESTOR" } },
        },
        include: { usuarios: true },
      });
      await criarTiposPadrao(tx, imob.id);
      return imob;
    }),
};
