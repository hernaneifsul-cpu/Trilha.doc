import { Prisma, TipoImovel } from "@prisma/client";
import { config } from "../config";
import { db } from "../db";
import { AppError } from "../errors";
import { eventoRepository as eventos } from "../repositories/eventoRepository";
import { negociacaoRepository as repo } from "../repositories/negociacaoRepository";
import { piorSituacao, situacaoPrazo, Situacao } from "./prazo";

type U = NonNullable<Express.Request["user"]>;
type ParteIn = { nome: string; cpf?: string };

export const ETAPAS = ["Proposta aceita", "Reunião de documentos", "Análise bancária", "Assinatura", "Registro em cartório", "Concluída"];
const naoEncontrada = () => new AppError(404, "Negociação não encontrada");

// Busca dentro do escopo (404 se não for do usuário) e confere se ele pode alterar.
export async function carregarParaAcao(u: U, id: string, exigeAndamento = true) {
  const n = await repo.buscarParaAcao(u, id);
  if (!n) throw naoEncontrada();
  if (u.papel !== "CORRETOR") throw new AppError(403, "O gestor acompanha as negociações em modo leitura");
  if (exigeAndamento && n.status !== "EM_ANDAMENTO") throw new AppError(409, "Esta negociação não está mais em andamento");
  return n;
}

type ComPrazo = { etapaAtual: number; status: string; itens: { validadeDias: number | null; dataEmissao: Date | null; status: string }[] };
// O alerta de prazo vale enquanto a negociação está ativa e antes do registro (etapa 5).
const prazoGeral = (n: ComPrazo): Situacao | null =>
  n.status === "EM_ANDAMENTO" && n.etapaAtual < 5
    ? piorSituacao(n.itens.filter((i) => i.status !== "DISPENSADO").map((i) => situacaoPrazo(i, config.ALERTA_DIAS).situacao))
    : null;

export const negociacaoService = {
  async criar(u: U, d: { endereco: string; matricula?: string; tipoImovel: TipoImovel; tipoId: string; compradores: ParteIn[]; vendedores: ParteIn[] }) {
    if (u.papel !== "CORRETOR") throw new AppError(403, "Somente corretores criam negociações");
    const id = await db.$transaction(async (tx) => {
      // O tipo precisa ser da própria imobiliária e estar ativo.
      const tipo = await tx.tipoNegocio.findFirst({ where: { id: d.tipoId, imobiliariaId: u.imobiliariaId, ativo: true } });
      if (!tipo) throw new AppError(400, "Tipo de negociação inválido");
      const imovel = await tx.imovel.create({ data: { imobiliariaId: u.imobiliariaId, endereco: d.endereco, matricula: d.matricula, tipo: d.tipoImovel } });
      const pessoaId = async (p: ParteIn) => {
        // Mesma pessoa (mesmo CPF) na mesma imobiliária reaproveita o cadastro.
        const existente = p.cpf ? await tx.pessoa.findFirst({ where: { imobiliariaId: u.imobiliariaId, cpf: p.cpf } }) : null;
        return (existente ?? (await tx.pessoa.create({ data: { imobiliariaId: u.imobiliariaId, nome: p.nome, cpf: p.cpf } }))).id;
      };
      const partes: { pessoaId: string; papel: "COMPRADOR" | "VENDEDOR" }[] = [];
      for (const p of d.compradores) partes.push({ pessoaId: await pessoaId(p), papel: "COMPRADOR" });
      for (const p of d.vendedores) partes.push({ pessoaId: await pessoaId(p), papel: "VENDEDOR" });

      const n = await tx.negociacao.create({
        data: {
          imobiliariaId: u.imobiliariaId, responsavelId: u.id, imovelId: imovel.id, tipoId: tipo.id, etapaAtual: 1,
          partes: { create: partes },
          etapas: { create: { ordem: 1 } },
        },
      });
      // Checklist: cópia do modelo do tipo escolhido.
      const modelo = await tx.modeloItem.findMany({ where: { tipoId: tipo.id, ativo: true } });
      await tx.negociacaoItem.createMany({
        data: modelo.map((m) => ({ negociacaoId: n.id, etapa: m.etapa, parte: m.parte, nome: m.nome, obrigatorio: m.obrigatorio, validadeDias: m.validadeDias })),
      });
      await eventos.registrar(tx, { negociacaoId: n.id, usuarioId: u.id, tipo: "NEGOCIACAO_CRIADA", descricao: "Negociação criada", dados: { tipo: tipo.nome, itens: modelo.length } });
      return n.id;
    });
    return this.detalhe(u, id);
  },

  async listar(u: U, f: { etapa?: number; status: "EM_ANDAMENTO" | "CONCLUIDA" | "CANCELADA" | "todas"; situacao?: Situacao }) {
    const lista = await repo.listar(u, { ...(f.status !== "todas" ? { status: f.status } : {}), ...(f.etapa ? { etapaAtual: f.etapa } : {}) });
    const resumo = lista.map((n) => {
      const daEtapa = n.itens.filter((i) => i.etapa === n.etapaAtual);
      return {
        id: n.id, tipo: n.tipo, status: n.status, etapaAtual: n.etapaAtual, etapaNome: ETAPAS[n.etapaAtual - 1],
        imovel: { endereco: n.imovel.endereco, tipo: n.imovel.tipo },
        responsavel: n.responsavel,
        partes: n.partes.map((p) => ({ nome: p.pessoa.nome, papel: p.papel })),
        progressoEtapa: { aprovados: daEtapa.filter((i) => i.status === "APROVADO" || i.status === "DISPENSADO").length, total: daEtapa.length },
        situacaoPrazo: prazoGeral(n),
        atualizadoEm: n.atualizadoEm,
      };
    });
    return f.situacao ? resumo.filter((n) => n.situacaoPrazo === f.situacao) : resumo;
  },

  async detalhe(u: U, id: string) {
    const n = await repo.buscarDetalhe(u, id);
    if (!n) throw naoEncontrada();
    const historico = await eventos.listar(id);
    return {
      id: n.id, tipo: n.tipo, status: n.status, motivoCancelamento: n.motivoCancelamento,
      etapaAtual: n.etapaAtual, etapaNome: ETAPAS[n.etapaAtual - 1], etapas: n.etapas,
      imovel: n.imovel, responsavel: n.responsavel, criadoEm: n.criadoEm,
      partes: n.partes.map((p) => ({ pessoaId: p.pessoaId, nome: p.pessoa.nome, cpf: p.pessoa.cpf, papel: p.papel })),
      situacaoPrazo: prazoGeral(n),
      itens: n.itens.map((i) => ({ ...i, prazo: situacaoPrazo(i.status === "DISPENSADO" ? { validadeDias: null, dataEmissao: null } : i, config.ALERTA_DIAS) })),
      historico: historico.map((e) => ({ id: e.id, tipo: e.tipo, descricao: e.descricao, dados: e.dados, autor: e.usuario.nome, autorAtivo: e.usuario.ativo, criadoEm: e.criadoEm })),
    };
  },

  async avancar(u: U, id: string) {
    const n = await carregarParaAcao(u, id);
    if (n.etapaAtual >= 6) throw new AppError(409, "A negociação já está na última etapa");
    const pendentes = n.itens.filter((i) => i.etapa === n.etapaAtual && i.obrigatorio && i.status !== "APROVADO" && i.status !== "DISPENSADO");
    if (pendentes.length)
      throw new AppError(409, `Há ${pendentes.length} documento(s) obrigatório(s) sem aprovação nesta etapa`, "ITENS_PENDENTES");
    const de = n.etapaAtual, para = de + 1;
    await db.$transaction(async (tx) => {
      const agora = new Date();
      await tx.negociacaoEtapa.updateMany({ where: { negociacaoId: id, ordem: de, concluidaEm: null }, data: { concluidaEm: agora } });
      await tx.negociacaoEtapa.create({ data: { negociacaoId: id, ordem: para, concluidaEm: para === 6 ? agora : null } });
      await tx.negociacao.update({ where: { id }, data: { etapaAtual: para, status: para === 6 ? "CONCLUIDA" : "EM_ANDAMENTO" } });
      await eventos.registrar(tx, { negociacaoId: id, usuarioId: u.id, tipo: "ETAPA_AVANCADA", descricao: `Etapa avançada: ${ETAPAS[de - 1]} → ${ETAPAS[para - 1]}`, dados: { de, para } });
    });
    return this.detalhe(u, id);
  },

  async retornar(u: U, id: string) {
    const n = await carregarParaAcao(u, id);
    if (n.etapaAtual <= 1) throw new AppError(409, "A negociação já está na primeira etapa");
    const de = n.etapaAtual, para = de - 1;
    await db.$transaction(async (tx) => {
      await tx.negociacaoEtapa.updateMany({ where: { negociacaoId: id, ordem: de, concluidaEm: null }, data: { concluidaEm: new Date() } });
      await tx.negociacaoEtapa.create({ data: { negociacaoId: id, ordem: para } });
      await tx.negociacao.update({ where: { id }, data: { etapaAtual: para } });
      await eventos.registrar(tx, { negociacaoId: id, usuarioId: u.id, tipo: "ETAPA_RETORNADA", descricao: `Etapa retornada: ${ETAPAS[de - 1]} → ${ETAPAS[para - 1]}`, dados: { de, para } });
    });
    return this.detalhe(u, id);
  },

  async adicionarNota(u: U, id: string, texto: string) {
    await carregarParaAcao(u, id, false);
    await eventos.registrar(db, { negociacaoId: id, usuarioId: u.id, tipo: "NOTA_ADICIONADA", descricao: texto });
    return this.detalhe(u, id);
  },

  async cancelar(u: U, id: string, motivo: string) {
    await carregarParaAcao(u, id);
    await db.$transaction(async (tx) => {
      await tx.negociacao.update({ where: { id }, data: { status: "CANCELADA", motivoCancelamento: motivo } });
      await eventos.registrar(tx, { negociacaoId: id, usuarioId: u.id, tipo: "NEGOCIACAO_CANCELADA", descricao: `Negociação cancelada. ${motivo}`, dados: { motivo } });
    });
    return this.detalhe(u, id);
  },

  // Única ação de escrita do gestor: passar a negociação a outro corretor da mesma imobiliária.
  async reatribuir(u: U, id: string, novoResponsavelId: string) {
    if (u.papel !== "GESTOR") throw new AppError(403, "Apenas o gestor pode reatribuir negociações");
    const n = await repo.buscarParaAcao(u, id);
    if (!n) throw naoEncontrada();
    if (n.status !== "EM_ANDAMENTO") throw new AppError(409, "Esta negociação não está mais em andamento");
    const novo = await db.usuario.findFirst({ where: { id: novoResponsavelId, imobiliariaId: u.imobiliariaId, papel: "CORRETOR", ativo: true } });
    if (!novo) throw new AppError(400, "Escolha um corretor ativo da sua imobiliária");
    if (novo.id === n.responsavelId) throw new AppError(409, "Este corretor já é o responsável");
    await db.$transaction(async (tx) => {
      await tx.negociacao.update({ where: { id }, data: { responsavelId: novo.id } });
      await eventos.registrar(tx, {
        negociacaoId: id, usuarioId: u.id, tipo: "RESPONSAVEL_ALTERADO",
        descricao: `Responsável alterado: ${n.responsavel.nome} → ${novo.nome}`, dados: { de: n.responsavelId, para: novo.id },
      });
    });
    return this.detalhe(u, id);
  },
};
