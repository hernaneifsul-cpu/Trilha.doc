import { Router } from "express";
import { asyncHandler as ah, exigeSenhaTrocada, requireAuth, requireGestor } from "../middleware/auth";
import { authController as a } from "../controllers/authController";
import { usuarioController as u } from "../controllers/usuarioController";
import { negociacoes } from "./negociacoes";
import { checklists } from "./checklists";
import { tipoController as tipo } from "../controllers/tipoController";
import { painelController as painel } from "../controllers/painelController";

export const routes = Router();

routes.get("/saude", (_req, res) => res.json({ ok: true }));

routes.post("/auth/registrar", ah(async (q, s) => a.registrar(q, s)));
routes.post("/auth/login", ah(async (q, s) => a.login(q, s)));
routes.post("/auth/logout", a.logout);
routes.get("/auth/me", requireAuth, a.me);
routes.post("/auth/trocar-senha", requireAuth, ah(async (q, s) => a.trocarSenha(q, s)));

// Equipe: apenas gestor, e só da própria imobiliária.
routes.get("/usuarios", requireAuth, exigeSenhaTrocada, requireGestor, ah(async (q, s) => u.listar(q, s)));
routes.post("/usuarios", requireAuth, exigeSenhaTrocada, requireGestor, ah(async (q, s) => u.criar(q, s)));
routes.patch("/usuarios/:id", requireAuth, exigeSenhaTrocada, requireGestor, ah(async (q, s) => u.atualizar(q, s)));
routes.post("/usuarios/:id/reatribuir", requireAuth, exigeSenhaTrocada, requireGestor, ah(async (q, s) => u.reatribuir(q, s)));

routes.get("/tipos-negociacao", requireAuth, exigeSenhaTrocada, ah(async (q, s) => tipo.listar(q, s)));
routes.use("/negociacoes", negociacoes);
routes.use("/checklists", checklists);
routes.get("/painel", requireAuth, exigeSenhaTrocada, requireGestor, ah(async (q, s) => painel.obter(q, s)));
