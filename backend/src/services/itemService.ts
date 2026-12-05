import { ParteChecklist, Prisma } from "@prisma/client";
import { config } from "../config";
import { db } from "../db";
import { AppError } from "../errors";
import { eventoRepository as eventos } from "../repositories/eventoRepository";
import { itemRepository } from "../repositories/itemRepository";
import { negociacaoRepository } from "../repositories/negociacaoRepository";
import { storage } from "../storage/local";
import { detectarTipo } from "./arquivoTipo";
import { carregarParaAcao, negociacaoService } from "./negociacaoService";
import { situacaoPrazo } from "./prazo";

type U = NonNullable<Express.Request["user"]>;

const parseData = (s: string) => new Date(`${s}T00:00:00.000Z`);
const fmt = (d: Date | null) => (d ? d.toISOString().slice(0, 10).split("-").reverse().join("/") : "sem data");
const toque = (tx: Prisma.TransactionClient, id: string) => tx.negociacao.update({ where: { id }, data: { atualizadoEm: new Date() } });

function validarEmissao(s: string) {
  if (s > new Date().toLocaleDateString("sv-SE")) throw new AppError(400, "A data de emissão não pode ser futura");
}

async function carregarItem(u: U, negId: string, itemId: string) {
  await carregarParaAcao(u, negId);
  const item = await itemRepository.buscar(negId, itemId);
  if (!item) throw new AppError(404, "Documento não encontrado");
  return item;
}

export const itemService = {
  async enviar(u: U, negId: string, itemId: string, file: { buffer: Buffer; originalname: string } | undefined, dataEmissao?: string) {
    const item = await carregarItem(u, negId, itemId);
    if (item.status === "APROVADO") throw new AppError(409, "Este documento já foi aprovado. Rejeite a aprovação antes de enviar outro arquivo.");
    if (item.status === "DISPENSADO") throw new AppError(409, "Este documento foi dispensado. Desfaça a dispensa para enviar um arquivo.");
    if (!file) throw new AppError(400, "Envie um arquivo no campo 'arquivo'");
    const tipo = detectarTipo(file.buffer);
    if (!tipo) throw new AppError(400, "Formato não aceito. Envie PDF, JPG ou PNG.");

    let emissao: Date | null = null;
    if (item.validadeDias) {
      if (dataEmissao) validarEmissao(dataEmissao);
      emissao = dataEmissao ? parseData(dataEmissao) : item.dataEmissao;
      if (!emissao) throw new AppError(400, "Informe a data de emissão deste documento", "EMISSAO_OBRIGATORIA");
    }

    const chave = await storage.salvar(`${u.imobiliariaId}/${negId}`, file.buffer, tipo.ext);
    try {
      await db.$transaction(async (tx) => {
        const a = await tx.arquivo.create({
          data: { itemId, enviadoPorId: u.id, nomeOriginal: file.originalname, caminho: chave, mimeType: tipo.mime, tamanhoBytes: file.buffer.length },
        });
        await tx.negociacaoItem.update({ where: { id: itemId }, data: { status: "ENVIADO", motivoRejeicao: null, dataEmissao: emissao } });
        await toque(tx, negId);
        await eventos.registrar(tx, {
          negociacaoId: negId, usuarioId: u.id, tipo: "ARQUIVO_ENVIADO", descricao: `Arquivo enviado: ${item.nome}`,
          dados: { itemId, arquivoId: a.id, nomeOriginal: file.originalname, dataEmissao: emissao ? fmt(emissao) : null },
        });
      });
    } catch (e) {
      await storage.remover(chave); // não deixa arquivo órfão se o banco falhar
      throw e;
    }
    return negociacaoService.detalhe(u, negId);
  },

  async definirEmissao(u: U, negId: string, itemId: string, dataEmissao: string) {
    const item = await carregarItem(u, negId, itemId);
    if (!item.validadeDias) throw new AppError(400, "Este documento não tem prazo de validade");
    if (item.status === "APROVADO") throw new AppError(409, "Documento aprovado: rejeite a aprovação para alterar a data");
    if (item.status === "DISPENSADO") throw new AppError(409, "Este documento foi dispensado");
    validarEmissao(dataEmissao);
    const nova = parseData(dataEmissao);
    await db.$transaction(async (tx) => {
      await tx.negociacaoItem.update({ where: { id: itemId }, data: { dataEmissao: nova } });
      await toque(tx, negId);
      await eventos.registrar(tx, {
        negociacaoId: negId, usuarioId: u.id, tipo: "EMISSAO_ALTERADA",
        descricao: `Data de emissão alterada: ${item.nome} (${fmt(item.dataEmissao)} → ${fmt(nova)})`, dados: { itemId },
      });
    });
    return negociacaoService.detalhe(u, negId);
  },

  async aprovar(u: U, negId: string, itemId: string) {
    const item = await carregarItem(u, negId, itemId);
    if (item.status !== "ENVIADO") throw new AppError(409, "Só é possível aprovar um documento que foi enviado");
    if (item.validadeDias && situacaoPrazo(item, config.ALERTA_DIAS).situacao === "VENCIDO")
      throw new AppError(409, "Documento vencido: solicite uma nova via antes de aprovar", "DOCUMENTO_VENCIDO");
    await db.$transaction(async (tx) => {
      await tx.negociacaoItem.update({ where: { id: itemId }, data: { status: "APROVADO" } });
      await toque(tx, negId);
      await eventos.registrar(tx, { negociacaoId: negId, usuarioId: u.id, tipo: "ITEM_APROVADO", descricao: `Item aprovado: ${item.nome}`, dados: { itemId } });
    });
    return negociacaoService.detalhe(u, negId);
  },

  async rejeitar(u: U, negId: string, itemId: string, motivo: string) {
    const item = await carregarItem(u, negId, itemId);
    if (item.status !== "ENVIADO" && item.status !== "APROVADO") throw new AppError(409, "Só é possível rejeitar um documento enviado ou aprovado");
    await db.$transaction(async (tx) => {
      await tx.negociacaoItem.update({ where: { id: itemId }, data: { status: "REJEITADO", motivoRejeicao: motivo } });
      await toque(tx, negId);
      await eventos.registrar(tx, { negociacaoId: negId, usuarioId: u.id, tipo: "ITEM_REJEITADO", descricao: `Item rejeitado: ${item.nome}. ${motivo}`, dados: { itemId, motivo } });
    });
    return negociacaoService.detalhe(u, negId);
  },

  // Exceção da negociação: dispensar um documento exige motivo e conta como resolvido para avançar.
  async dispensar(u: U, negId: string, itemId: string, motivo: string) {
    const item = await carregarItem(u, negId, itemId);
    if (item.status === "DISPENSADO") throw new AppError(409, "Este documento já foi dispensado");
    if (item.status === "APROVADO") throw new AppError(409, "Documento aprovado: revogue a aprovação antes de dispensar");
    await db.$transaction(async (tx) => {
      await tx.negociacaoItem.update({ where: { id: itemId }, data: { status: "DISPENSADO", motivoDispensa: motivo } });
      await toque(tx, negId);
      await eventos.registrar(tx, { negociacaoId: negId, usuarioId: u.id, tipo: "ITEM_DISPENSADO", descricao: `Documento dispensado: ${item.nome}. ${motivo}`, dados: { itemId, motivo } });
    });
    return negociacaoService.detalhe(u, negId);
  },

  async reativar(u: U, negId: string, itemId: string) {
    const item = await carregarItem(u, negId, itemId);
    if (item.status !== "DISPENSADO") throw new AppError(409, "Só é possível desfazer a dispensa de um documento dispensado");
    await db.$transaction(async (tx) => {
      await tx.negociacaoItem.update({ where: { id: itemId }, data: { status: "PENDENTE", motivoDispensa: null } });
      await toque(tx, negId);
      await eventos.registrar(tx, { negociacaoId: negId, usuarioId: u.id, tipo: "ITEM_REATIVADO", descricao: `Dispensa desfeita: ${item.nome}`, dados: { itemId } });
    });
    return negociacaoService.detalhe(u, negId);
  },

  // Documento avulso: existe só nesta negociação (o checklist-modelo não muda).
  async adicionarAvulso(u: U, negId: string, d: { nome: string; etapa: number; parte: ParteChecklist; obrigatorio: boolean; validadeDias?: number | null }) {
    await carregarParaAcao(u, negId);
    const repetido = await db.negociacaoItem.findFirst({ where: { negociacaoId: negId, etapa: d.etapa, parte: d.parte, nome: d.nome } });
    if (repetido) throw new AppError(409, "Este documento já existe nesta etapa e parte");
    await db.$transaction(async (tx) => {
      const novo = await tx.negociacaoItem.create({
        data: { negociacaoId: negId, etapa: d.etapa, parte: d.parte, nome: d.nome, obrigatorio: d.obrigatorio, validadeDias: d.validadeDias ?? null, avulso: true },
      });
      await toque(tx, negId);
      await eventos.registrar(tx, {
        negociacaoId: negId, usuarioId: u.id, tipo: "ITEM_ADICIONADO", descricao: `Documento avulso adicionado: ${d.nome}`,
        dados: { itemId: novo.id, etapa: d.etapa, parte: d.parte, obrigatorio: d.obrigatorio },
      });
    });
    return negociacaoService.detalhe(u, negId);
  },

  // Leitura: corretor responsável ou gestor da imobiliária (mesmo escopo da negociação).
  async arquivo(u: U, negId: string, itemId: string, arquivoId: string) {
    if (!(await negociacaoRepository.buscarParaAcao(u, negId))) throw new AppError(404, "Negociação não encontrada");
    const a = await itemRepository.buscarArquivo(negId, itemId, arquivoId);
    if (!a) throw new AppError(404, "Arquivo não encontrado");
    return { caminhoAbsoluto: storage.caminhoAbsoluto(a.caminho), nomeOriginal: a.nomeOriginal, mimeType: a.mimeType };
  },
};
