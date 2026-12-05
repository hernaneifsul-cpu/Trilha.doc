export type Papel = "CORRETOR" | "GESTOR";
export type SituacaoPrazo = "EM_DIA" | "ATENCAO" | "VENCIDO";

export interface Usuario {
  id: string;
  nome: string;
  email?: string;
  papel: Papel;
  imobiliariaId: string;
  trocarSenha: boolean;
  ativo?: boolean;            // só na lista da equipe
  negociacoesAtivas?: number; // só na lista da equipe
}

export interface NegociacaoResumo {
  id: string;
  tipo: { id: string; nome: string };
  status: "EM_ANDAMENTO" | "CONCLUIDA" | "CANCELADA";
  etapaAtual: number;
  etapaNome: string;
  imovel: { endereco: string; tipo: string };
  responsavel: { id: string; nome: string };
  partes: { nome: string; papel: "COMPRADOR" | "VENDEDOR" }[];
  progressoEtapa: { aprovados: number; total: number };
  situacaoPrazo: SituacaoPrazo | null;
  atualizadoEm: string;
}

export const ETAPAS = ["Proposta aceita", "Reunião de documentos", "Análise bancária", "Assinatura", "Registro em cartório", "Concluída"];

export type StatusItem = "PENDENTE" | "ENVIADO" | "APROVADO" | "REJEITADO" | "DISPENSADO";
export type ParteChecklist = "COMPRADOR" | "VENDEDOR" | "IMOVEL" | "NEGOCIACAO";

export interface Arquivo {
  id: string; nomeOriginal: string; mimeType: string; tamanhoBytes: number; enviadoEm: string; enviadoPor: { nome: string };
}
export interface Item {
  id: string; etapa: number; parte: ParteChecklist; nome: string; obrigatorio: boolean; validadeDias: number | null;
  status: StatusItem; motivoRejeicao: string | null; motivoDispensa: string | null; avulso: boolean; dataEmissao: string | null; arquivos: Arquivo[];
  prazo: { vencimento: string | null; diasRestantes: number | null; situacao: SituacaoPrazo | null };
}
export interface Evento { id: string; tipo: string; descricao: string; autor: string; autorAtivo?: boolean; criadoEm: string }
export interface NegociacaoDetalhe {
  id: string; tipo: NegociacaoResumo["tipo"]; status: NegociacaoResumo["status"]; motivoCancelamento: string | null;
  etapaAtual: number; etapaNome: string; etapas: { id: string; ordem: number; iniciadaEm: string; concluidaEm: string | null }[];
  imovel: { endereco: string; matricula: string | null; tipo: string };
  responsavel: { id: string; nome: string };
  partes: { pessoaId: string; nome: string; cpf: string | null; papel: "COMPRADOR" | "VENDEDOR" }[];
  situacaoPrazo: SituacaoPrazo | null; itens: Item[]; historico: Evento[];
}
export interface TipoNegocio { id: string; nome: string; totalItens: number }

export interface PainelDados {
  totais: { ativas: number; prazosVencidos: number; prazosEmAtencao: number };
  faixaCarga: { min: number; max: number };
  carga: { id: string; nome: string; ativas: number; situacao: "NO_LIMITE" | "NA_FAIXA" | "COM_FOLGA"; dispensas: number }[];
  porEtapa: { etapa: number; nome: string; total: number }[];
  prazos: { negociacaoId: string; imovel: string; responsavel: string; documento: string; vencimento: string; diasRestantes: number; situacao: SituacaoPrazo }[];
}

export interface TipoLista { id: string; nome: string; ativo: boolean; padrao: boolean; totalItens: number }
export interface ModeloItemDto {
  id: string; etapa: number; parte: ParteChecklist; nome: string; obrigatorio: boolean; validadeDias: number | null; ativo: boolean;
}
export interface TipoDetalhe { id: string; nome: string; ativo: boolean; padrao: boolean; itens: ModeloItemDto[] }
