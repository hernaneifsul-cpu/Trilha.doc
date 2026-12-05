import { Router } from "express";
import { asyncHandler as ah, exigeSenhaTrocada, requireAuth } from "../middleware/auth";
import { negociacaoController as c } from "../controllers/negociacaoController";
import { itemController as it } from "../controllers/itemController";
import { upload } from "../middleware/upload";

export const negociacoes = Router();
negociacoes.use(requireAuth, exigeSenhaTrocada);

negociacoes.get("/", ah(async (q, s) => c.listar(q, s)));
negociacoes.post("/", ah(async (q, s) => c.criar(q, s)));
negociacoes.get("/:id", ah(async (q, s) => c.detalhe(q, s)));
negociacoes.post("/:id/avancar", ah(async (q, s) => c.avancar(q, s)));
negociacoes.post("/:id/retornar", ah(async (q, s) => c.retornar(q, s)));
negociacoes.post("/:id/notas", ah(async (q, s) => c.nota(q, s)));
negociacoes.post("/:id/cancelar", ah(async (q, s) => c.cancelar(q, s)));
negociacoes.post("/:id/responsavel", ah(async (q, s) => c.reatribuir(q, s)));

// Documentos do checklist
negociacoes.post("/:id/itens", ah(async (q, s) => it.avulso(q, s)));
negociacoes.post("/:id/itens/:itemId/dispensar", ah(async (q, s) => it.dispensar(q, s)));
negociacoes.post("/:id/itens/:itemId/reativar", ah(async (q, s) => it.reativar(q, s)));
negociacoes.post("/:id/itens/:itemId/arquivos", upload, ah(async (q, s) => it.enviar(q, s)));
negociacoes.get("/:id/itens/:itemId/arquivos/:arquivoId", ah(async (q, s, n) => it.baixar(q, s, n)));
negociacoes.patch("/:id/itens/:itemId/emissao", ah(async (q, s) => it.emissao(q, s)));
negociacoes.post("/:id/itens/:itemId/aprovar", ah(async (q, s) => it.aprovar(q, s)));
negociacoes.post("/:id/itens/:itemId/rejeitar", ah(async (q, s) => it.rejeitar(q, s)));
