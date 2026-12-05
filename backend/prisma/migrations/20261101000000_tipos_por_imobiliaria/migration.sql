-- Tipos de negociação e checklists-modelo passam a ser POR IMOBILIÁRIA.
-- Converte os dados existentes: cada imobiliária recebe os 3 tipos de fábrica com o checklist atual,
-- e cada negociação passa a apontar para o tipo equivalente da sua imobiliária.

-- 1. Tabela de tipos
CREATE TABLE "TipoNegocio" (
    "id" TEXT NOT NULL,
    "imobiliariaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "chavePadrao" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TipoNegocio_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TipoNegocio_imobiliariaId_nome_key" ON "TipoNegocio"("imobiliariaId", "nome");
CREATE INDEX "TipoNegocio_imobiliariaId_idx" ON "TipoNegocio"("imobiliariaId");
ALTER TABLE "TipoNegocio" ADD CONSTRAINT "TipoNegocio_imobiliariaId_fkey" FOREIGN KEY ("imobiliariaId") REFERENCES "Imobiliaria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 2. Os 3 tipos de fábrica para cada imobiliária existente
INSERT INTO "TipoNegocio" ("id", "imobiliariaId", "nome", "chavePadrao")
SELECT gen_random_uuid()::text, i."id", t."nome", t."chave"
FROM "Imobiliaria" i
CROSS JOIN (VALUES
  ('Compra e venda com financiamento bancário', 'FINANCIAMENTO'),
  ('Compra e venda com FGTS', 'FGTS'),
  ('Compra e venda à vista', 'A_VISTA')
) AS t("nome", "chave");

-- 3. Checklist-modelo: a tabela antiga (global) vira temporária e é copiada para cada tipo
ALTER TABLE "ModeloItem" RENAME CONSTRAINT "ModeloItem_pkey" TO "ModeloItem_old_pkey";
ALTER INDEX "ModeloItem_tipo_etapa_parte_nome_key" RENAME TO "ModeloItem_old_tipo_etapa_parte_nome_key";
ALTER TABLE "ModeloItem" RENAME TO "ModeloItem_old";

CREATE TABLE "ModeloItem" (
    "id" TEXT NOT NULL,
    "tipoId" TEXT NOT NULL,
    "etapa" INTEGER NOT NULL,
    "parte" "ParteChecklist" NOT NULL,
    "nome" TEXT NOT NULL,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT true,
    "validadeDias" INTEGER,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "ModeloItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ModeloItem_tipoId_etapa_parte_nome_key" ON "ModeloItem"("tipoId", "etapa", "parte", "nome");
ALTER TABLE "ModeloItem" ADD CONSTRAINT "ModeloItem_tipoId_fkey" FOREIGN KEY ("tipoId") REFERENCES "TipoNegocio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "ModeloItem" ("id", "tipoId", "etapa", "parte", "nome", "obrigatorio", "validadeDias")
SELECT gen_random_uuid()::text, t."id", o."etapa", o."parte", o."nome", o."obrigatorio", o."validadeDias"
FROM "ModeloItem_old" o
JOIN "TipoNegocio" t ON t."chavePadrao" = o."tipo"::text;

DROP TABLE "ModeloItem_old";

-- 4. Negociações apontam para o tipo da própria imobiliária
ALTER TABLE "Negociacao" ADD COLUMN "tipoId" TEXT;
UPDATE "Negociacao" n SET "tipoId" = t."id"
FROM "TipoNegocio" t
WHERE t."imobiliariaId" = n."imobiliariaId" AND t."chavePadrao" = n."tipo"::text;
ALTER TABLE "Negociacao" ALTER COLUMN "tipoId" SET NOT NULL;
ALTER TABLE "Negociacao" DROP COLUMN "tipo";
ALTER TABLE "Negociacao" ADD CONSTRAINT "Negociacao_tipoId_fkey" FOREIGN KEY ("tipoId") REFERENCES "TipoNegocio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5. O enum antigo não é mais usado
DROP TYPE "TipoNegociacao";
