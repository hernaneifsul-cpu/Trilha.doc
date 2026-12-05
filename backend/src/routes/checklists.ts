import { Router } from "express";
import { asyncHandler as ah, exigeSenhaTrocada, requireAuth, requireGestor } from "../middleware/auth";
import { checklistController as c } from "../controllers/checklistController";

// Tipos de negociação e checklists-modelo: só o gestor, e só da própria imobiliária.
export const checklists = Router();
checklists.use(requireAuth, exigeSenhaTrocada, requireGestor);

checklists.get("/tipos", ah(async (q, s) => c.listarTipos(q, s)));
checklists.post("/tipos", ah(async (q, s) => c.criarTipo(q, s)));
checklists.get("/tipos/:id", ah(async (q, s) => c.detalhe(q, s)));
checklists.patch("/tipos/:id", ah(async (q, s) => c.atualizarTipo(q, s)));
checklists.post("/tipos/:id/itens", ah(async (q, s) => c.adicionarItem(q, s)));
checklists.post("/tipos/:id/restaurar", ah(async (q, s) => c.restaurar(q, s)));
checklists.patch("/itens/:itemId", ah(async (q, s) => c.atualizarItem(q, s)));
