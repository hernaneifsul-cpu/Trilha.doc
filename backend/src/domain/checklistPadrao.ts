import type { ParteChecklist as P } from "@prisma/client";

export const ETAPAS = ["Proposta aceita", "Reunião de documentos", "Análise bancária", "Assinatura", "Registro em cartório", "Concluída"];

// [etapa, parte, nome, obrigatório, validade em dias]. Validades variam por cartório/município: revisar.
export type ItemPadrao = [number, P, string, boolean, number | null];

const comuns: ItemPadrao[] = [
  [1, "NEGOCIACAO", "Proposta de compra aceita e assinada", true, null],
  [2, "COMPRADOR", "RG/CNH e CPF", true, null],
  [2, "COMPRADOR", "Certidão de estado civil", true, null],
  [2, "COMPRADOR", "Comprovante de residência", true, 90],
  [2, "VENDEDOR", "RG/CNH e CPF", true, null],
  [2, "VENDEDOR", "Certidão de estado civil", true, null],
  [2, "VENDEDOR", "Certidão negativa de débitos federais", true, 180],
  [2, "VENDEDOR", "Certidão negativa trabalhista (CNDT)", true, 180],
  [2, "VENDEDOR", "Certidões de distribuidores cíveis e fiscais", true, 30],
  [2, "IMOVEL", "Matrícula atualizada", true, 30],
  [2, "IMOVEL", "Certidão negativa de IPTU", true, 30],
  [2, "IMOVEL", "Declaração de quitação de condomínio", false, 30],
  [4, "NEGOCIACAO", "Contrato/escritura assinado", true, null],
  [5, "NEGOCIACAO", "Guia de ITBI paga", true, null],
  [5, "IMOVEL", "Matrícula com registro averbado", true, null],
];
const financiamento: ItemPadrao[] = [
  [3, "COMPRADOR", "Comprovante de renda", true, 90],
  [3, "COMPRADOR", "Extratos bancários dos últimos 3 meses", true, 30],
  [3, "COMPRADOR", "Ficha cadastral/proposta de financiamento", true, null],
  [3, "IMOVEL", "Laudo de avaliação do imóvel pelo banco", true, null],
  [3, "NEGOCIACAO", "Carta de aprovação de crédito", true, null],
];
const fgts: ItemPadrao[] = [
  [3, "COMPRADOR", "Extrato do FGTS", true, 30],
  [3, "COMPRADOR", "Autorização/declaração de uso do FGTS", true, null],
];
const aVista: ItemPadrao[] = [[2, "COMPRADOR", "Comprovação de origem dos recursos", false, null]];

// Tipos de fábrica: copiados para cada imobiliária no cadastro.
export const TIPOS_PADRAO = [
  { chave: "FINANCIAMENTO", nome: "Compra e venda com financiamento bancário", itens: [...comuns, ...financiamento] },
  { chave: "FGTS", nome: "Compra e venda com FGTS", itens: [...comuns, ...financiamento, ...fgts] },
  { chave: "A_VISTA", nome: "Compra e venda à vista", itens: [...comuns, ...aVista] },
];
