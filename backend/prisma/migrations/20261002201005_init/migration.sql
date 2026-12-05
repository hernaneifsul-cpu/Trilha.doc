-- CreateEnum
CREATE TYPE "PapelUsuario" AS ENUM ('CORRETOR', 'GESTOR');

-- CreateEnum
CREATE TYPE "TipoNegociacao" AS ENUM ('FINANCIAMENTO', 'FGTS', 'A_VISTA');

-- CreateEnum
CREATE TYPE "StatusNegociacao" AS ENUM ('EM_ANDAMENTO', 'CONCLUIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "PapelParte" AS ENUM ('COMPRADOR', 'VENDEDOR');

-- CreateEnum
CREATE TYPE "ParteChecklist" AS ENUM ('COMPRADOR', 'VENDEDOR', 'IMOVEL', 'NEGOCIACAO');

-- CreateEnum
CREATE TYPE "StatusItem" AS ENUM ('PENDENTE', 'ENVIADO', 'APROVADO', 'REJEITADO');

-- CreateEnum
CREATE TYPE "TipoImovel" AS ENUM ('APARTAMENTO', 'CASA', 'TERRENO', 'OUTRO');

-- CreateEnum
CREATE TYPE "TipoEvento" AS ENUM ('NEGOCIACAO_CRIADA', 'ETAPA_AVANCADA', 'ETAPA_RETORNADA', 'RESPONSAVEL_ALTERADO', 'PESSOA_ADICIONADA', 'PESSOA_REMOVIDA', 'ARQUIVO_ENVIADO', 'ITEM_APROVADO', 'ITEM_REJEITADO', 'EMISSAO_ALTERADA', 'NOTA_ADICIONADA', 'NEGOCIACAO_CANCELADA');

-- CreateTable
CREATE TABLE "Imobiliaria" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "criadoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Imobiliaria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "imobiliariaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "papel" "PapelUsuario" NOT NULL,
    "trocarSenha" BOOLEAN NOT NULL DEFAULT false,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pessoa" (
    "id" TEXT NOT NULL,
    "imobiliariaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cpf" TEXT,
    "email" TEXT,
    "telefone" TEXT,
    "criadoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pessoa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Imovel" (
    "id" TEXT NOT NULL,
    "imobiliariaId" TEXT NOT NULL,
    "endereco" TEXT NOT NULL,
    "matricula" TEXT,
    "tipo" "TipoImovel" NOT NULL DEFAULT 'APARTAMENTO',
    "criadoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Imovel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Negociacao" (
    "id" TEXT NOT NULL,
    "imobiliariaId" TEXT NOT NULL,
    "responsavelId" TEXT NOT NULL,
    "imovelId" TEXT NOT NULL,
    "tipo" "TipoNegociacao" NOT NULL,
    "status" "StatusNegociacao" NOT NULL DEFAULT 'EM_ANDAMENTO',
    "etapaAtual" INTEGER NOT NULL DEFAULT 1,
    "motivoCancelamento" TEXT,
    "criadoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Negociacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NegociacaoParte" (
    "id" TEXT NOT NULL,
    "negociacaoId" TEXT NOT NULL,
    "pessoaId" TEXT NOT NULL,
    "papel" "PapelParte" NOT NULL,

    CONSTRAINT "NegociacaoParte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModeloEtapa" (
    "ordem" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,

    CONSTRAINT "ModeloEtapa_pkey" PRIMARY KEY ("ordem")
);

-- CreateTable
CREATE TABLE "NegociacaoEtapa" (
    "id" TEXT NOT NULL,
    "negociacaoId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "iniciadaEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "concluidaEm" TIMESTAMPTZ,

    CONSTRAINT "NegociacaoEtapa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModeloItem" (
    "id" TEXT NOT NULL,
    "tipo" "TipoNegociacao" NOT NULL,
    "etapa" INTEGER NOT NULL,
    "parte" "ParteChecklist" NOT NULL,
    "nome" TEXT NOT NULL,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT true,
    "validadeDias" INTEGER,

    CONSTRAINT "ModeloItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NegociacaoItem" (
    "id" TEXT NOT NULL,
    "negociacaoId" TEXT NOT NULL,
    "etapa" INTEGER NOT NULL,
    "parte" "ParteChecklist" NOT NULL,
    "nome" TEXT NOT NULL,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT true,
    "validadeDias" INTEGER,
    "status" "StatusItem" NOT NULL DEFAULT 'PENDENTE',
    "motivoRejeicao" TEXT,
    "dataEmissao" DATE,

    CONSTRAINT "NegociacaoItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Arquivo" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "enviadoPorId" TEXT NOT NULL,
    "nomeOriginal" TEXT NOT NULL,
    "caminho" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "tamanhoBytes" INTEGER NOT NULL,
    "enviadoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Arquivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoHistorico" (
    "id" TEXT NOT NULL,
    "negociacaoId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tipo" "TipoEvento" NOT NULL,
    "descricao" TEXT NOT NULL,
    "dados" JSONB,
    "criadoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoHistorico_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE INDEX "Usuario_imobiliariaId_idx" ON "Usuario"("imobiliariaId");

-- CreateIndex
CREATE INDEX "Pessoa_imobiliariaId_idx" ON "Pessoa"("imobiliariaId");

-- CreateIndex
CREATE INDEX "Imovel_imobiliariaId_idx" ON "Imovel"("imobiliariaId");

-- CreateIndex
CREATE INDEX "Negociacao_imobiliariaId_status_idx" ON "Negociacao"("imobiliariaId", "status");

-- CreateIndex
CREATE INDEX "Negociacao_responsavelId_status_idx" ON "Negociacao"("responsavelId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "NegociacaoParte_negociacaoId_pessoaId_papel_key" ON "NegociacaoParte"("negociacaoId", "pessoaId", "papel");

-- CreateIndex
CREATE INDEX "NegociacaoEtapa_negociacaoId_ordem_idx" ON "NegociacaoEtapa"("negociacaoId", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "ModeloItem_tipo_etapa_parte_nome_key" ON "ModeloItem"("tipo", "etapa", "parte", "nome");

-- CreateIndex
CREATE INDEX "NegociacaoItem_negociacaoId_etapa_idx" ON "NegociacaoItem"("negociacaoId", "etapa");

-- CreateIndex
CREATE INDEX "Arquivo_itemId_idx" ON "Arquivo"("itemId");

-- CreateIndex
CREATE INDEX "EventoHistorico_negociacaoId_criadoEm_idx" ON "EventoHistorico"("negociacaoId", "criadoEm");

-- AddForeignKey
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_imobiliariaId_fkey" FOREIGN KEY ("imobiliariaId") REFERENCES "Imobiliaria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pessoa" ADD CONSTRAINT "Pessoa_imobiliariaId_fkey" FOREIGN KEY ("imobiliariaId") REFERENCES "Imobiliaria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Imovel" ADD CONSTRAINT "Imovel_imobiliariaId_fkey" FOREIGN KEY ("imobiliariaId") REFERENCES "Imobiliaria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Negociacao" ADD CONSTRAINT "Negociacao_imobiliariaId_fkey" FOREIGN KEY ("imobiliariaId") REFERENCES "Imobiliaria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Negociacao" ADD CONSTRAINT "Negociacao_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Negociacao" ADD CONSTRAINT "Negociacao_imovelId_fkey" FOREIGN KEY ("imovelId") REFERENCES "Imovel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Negociacao" ADD CONSTRAINT "Negociacao_etapaAtual_fkey" FOREIGN KEY ("etapaAtual") REFERENCES "ModeloEtapa"("ordem") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NegociacaoParte" ADD CONSTRAINT "NegociacaoParte_negociacaoId_fkey" FOREIGN KEY ("negociacaoId") REFERENCES "Negociacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NegociacaoParte" ADD CONSTRAINT "NegociacaoParte_pessoaId_fkey" FOREIGN KEY ("pessoaId") REFERENCES "Pessoa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NegociacaoEtapa" ADD CONSTRAINT "NegociacaoEtapa_negociacaoId_fkey" FOREIGN KEY ("negociacaoId") REFERENCES "Negociacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NegociacaoItem" ADD CONSTRAINT "NegociacaoItem_negociacaoId_fkey" FOREIGN KEY ("negociacaoId") REFERENCES "Negociacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Arquivo" ADD CONSTRAINT "Arquivo_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "NegociacaoItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Arquivo" ADD CONSTRAINT "Arquivo_enviadoPorId_fkey" FOREIGN KEY ("enviadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoHistorico" ADD CONSTRAINT "EventoHistorico_negociacaoId_fkey" FOREIGN KEY ("negociacaoId") REFERENCES "Negociacao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoHistorico" ADD CONSTRAINT "EventoHistorico_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
