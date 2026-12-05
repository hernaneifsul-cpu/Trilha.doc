-- Aplicar como migration SQL própria: npx prisma migrate dev --create-only --name imutabilidade_historico
-- e colar este conteúdo no migration.sql gerado.
CREATE OR REPLACE FUNCTION bloquear_alteracao_evento() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'EventoHistorico é imutável: % não é permitido', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER evento_historico_imutavel
BEFORE UPDATE OR DELETE ON "EventoHistorico"
FOR EACH ROW EXECUTE FUNCTION bloquear_alteracao_evento();
