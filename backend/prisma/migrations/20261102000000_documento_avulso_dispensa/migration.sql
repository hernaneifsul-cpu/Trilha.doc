-- Exceções na negociação: documento avulso e dispensa de documento (com motivo).
ALTER TYPE "StatusItem" ADD VALUE 'DISPENSADO';
ALTER TYPE "TipoEvento" ADD VALUE 'ITEM_ADICIONADO';
ALTER TYPE "TipoEvento" ADD VALUE 'ITEM_DISPENSADO';
ALTER TYPE "TipoEvento" ADD VALUE 'ITEM_REATIVADO';

ALTER TABLE "NegociacaoItem" ADD COLUMN "avulso" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "motivoDispensa" TEXT;
