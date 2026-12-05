import { Request, Response } from "express";
import { z } from "zod";
import { config } from "../config";
import { authService } from "../services/authService";

const email = z.string().trim().toLowerCase().email("E-mail inválido");
const senha = z.string().min(8, "A senha precisa ter ao menos 8 caracteres").max(72);

const cookie = { httpOnly: true, sameSite: "lax" as const, secure: config.isProd, maxAge: config.sessaoHoras * 3600_000 };

export const authController = {
  async registrar(req: Request, res: Response) {
    const d = z.object({ imobiliaria: z.string().trim().min(2), nome: z.string().trim().min(2), email, senha }).parse(req.body);
    const { usuario, token } = await authService.registrar(d);
    res.cookie("token", token, cookie).status(201).json({ usuario });
  },
  async login(req: Request, res: Response) {
    const d = z.object({ email, senha: z.string().min(1) }).parse(req.body);
    const { usuario, token } = await authService.login(d.email, d.senha);
    res.cookie("token", token, cookie).json({ usuario });
  },
  logout(_req: Request, res: Response) {
    res.clearCookie("token", { ...cookie, maxAge: undefined }).status(204).end();
  },
  me(req: Request, res: Response) {
    res.json({ usuario: req.user });
  },
  async trocarSenha(req: Request, res: Response) {
    const d = z.object({ senhaAtual: z.string().min(1), novaSenha: senha }).parse(req.body);
    await authService.trocarSenha(req.user!.id, d.senhaAtual, d.novaSenha);
    res.status(204).end();
  },
};
