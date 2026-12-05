import { NextFunction, Request, RequestHandler, Response } from "express";
import { AppError } from "../errors";
import { authService } from "../services/authService";
import { usuarioRepository } from "../repositories/usuarioRepository";

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => { fn(req, res, next).catch(next); };

// Identifica o usuário a cada requisição, direto do banco: conta desativada perde acesso na hora.
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.token;
  if (!token) throw new AppError(401, "Faça login para continuar");
  const u = await usuarioRepository.findById(authService.verificarToken(token));
  if (!u || !u.ativo) throw new AppError(401, "Sessão inválida. Entre novamente.");
  req.user = { id: u.id, nome: u.nome, imobiliariaId: u.imobiliariaId, papel: u.papel, trocarSenha: u.trocarSenha };
  next();
});

// Senha provisória: só libera /auth/me e /auth/trocar-senha até ser trocada.
export const exigeSenhaTrocada: RequestHandler = (req, _res, next) => {
  if (req.user?.trocarSenha) return next(new AppError(403, "Defina uma nova senha para continuar", "TROCAR_SENHA"));
  next();
};

export const requireGestor: RequestHandler = (req, _res, next) => {
  if (req.user?.papel !== "GESTOR") return next(new AppError(403, "Apenas o gestor pode fazer isso"));
  next();
};
