import bcrypt from "bcryptjs";
import { db } from "../db";
import { eventoRepository as eventos } from "../repositories/eventoRepository";
import { AppError } from "../errors";
import { usuarioRepository as repo } from "../repositories/usuarioRepository";
import { usuarioPublico } from "./authService";

type Gestor = NonNullable<Express.Request["user"]>;

export const usuarioService = {
  async listar(gestor: Gestor) {
    const [usuarios, ativas] = await Promise.all([repo.listarPorImobiliaria(gestor.imobiliariaId), repo.contarNegociacoesAtivas(gestor.imobiliariaId)]);
    return usuarios.map((u) => ({ ...usuarioPublico(u), ativo: u.ativo, negociacoesAtivas: ativas[u.id] ?? 0 }));
  },

  // Só o gestor cria corretores, sempre dentro da própria imobiliária.
  async criarCorretor(gestor: Gestor, d: { nome: string; email: string; senhaProvisoria: string }) {
    if (await repo.findByEmail(d.email)) throw new AppError(409, "Este e-mail já está cadastrado");
    const u = await repo.criar({
      imobiliariaId: gestor.imobiliariaId, nome: d.nome, email: d.email,
      senhaHash: await bcrypt.hash(d.senhaProvisoria, 12), papel: "CORRETOR", trocarSenha: true,
    });
    return usuarioPublico(u);
  },

  // Desativar só é liberado sem negociações em andamento: antes, reatribua (em lote ou uma a uma).
  // O corretor continua como autor do que fez, e o e-mail dele segue reservado.
  async alterarAtivo(gestor: Gestor, id: string, ativo: boolean) {
    const alvo = await corretorDaImobiliaria(gestor, id);
    if (!ativo) {
      const n = (await repo.contarNegociacoesAtivas(gestor.imobiliariaId))[id] ?? 0;
      if (n > 0) throw new AppError(409, `${alvo.nome} tem ${n} negociação(ões) em andamento. Reatribua antes de desativar.`, "NEGOCIACOES_ATIVAS");
    }
    const u = await repo.atualizarAtivo(id, ativo);
    return { ...usuarioPublico(u), ativo: u.ativo, negociacoesAtivas: 0 };
  },

  // Passa todas as negociações EM ANDAMENTO de um corretor para outro, com um evento em cada uma.
  async reatribuirTodas(gestor: Gestor, deId: string, paraId: string) {
    const de = await corretorDaImobiliaria(gestor, deId);
    const para = await repo.findById(paraId);
    if (!para || para.imobiliariaId !== gestor.imobiliariaId || para.papel !== "CORRETOR" || !para.ativo)
      throw new AppError(400, "Escolha um corretor ativo da sua imobiliária");
    if (para.id === de.id) throw new AppError(409, "O destino precisa ser outro corretor");
    const movidas = await db.$transaction(async (tx) => {
      const negs = await tx.negociacao.findMany({ where: { imobiliariaId: gestor.imobiliariaId, responsavelId: de.id, status: "EM_ANDAMENTO" }, select: { id: true } });
      for (const n of negs) {
        await tx.negociacao.update({ where: { id: n.id }, data: { responsavelId: para.id } });
        await eventos.registrar(tx, {
          negociacaoId: n.id, usuarioId: gestor.id, tipo: "RESPONSAVEL_ALTERADO",
          descricao: `Responsável alterado: ${de.nome} → ${para.nome}`, dados: { de: de.id, para: para.id, lote: true },
        });
      }
      return negs.length;
    });
    return { movidas };
  },
};

// Só corretores da própria imobiliária podem ser desativados; o gestor nunca a si mesmo.
async function corretorDaImobiliaria(gestor: Gestor, id: string) {
  const u = await repo.findById(id);
  if (!u || u.imobiliariaId !== gestor.imobiliariaId) throw new AppError(404, "Usuário não encontrado");
  if (u.id === gestor.id) throw new AppError(409, "Você não pode alterar a própria conta");
  if (u.papel !== "CORRETOR") throw new AppError(400, "Somente corretores podem ser desativados");
  return u;
}
