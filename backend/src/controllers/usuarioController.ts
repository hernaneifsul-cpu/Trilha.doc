import { Request, Response } from "express";
import { z } from "zod";
import { usuarioService } from "../services/usuarioService";

export const usuarioController = {
  async listar(req: Request, res: Response) {
    res.json({ usuarios: await usuarioService.listar(req.user!) });
  },
  async criar(req: Request, res: Response) {
    const d = z.object({
      nome: z.string().trim().min(2),
      email: z.string().trim().toLowerCase().email("E-mail inválido"),
      senhaProvisoria: z.string().min(8, "A senha provisória precisa ter ao menos 8 caracteres").max(72),
    }).parse(req.body);
    res.status(201).json({ usuario: await usuarioService.criarCorretor(req.user!, d) });
  },
  async atualizar(req: Request, res: Response) {
    const { ativo } = z.object({ ativo: z.boolean() }).parse(req.body);
    res.json({ usuario: await usuarioService.alterarAtivo(req.user!, req.params.id, ativo) });
  },
  async reatribuir(req: Request, res: Response) {
    const { paraId } = z.object({ paraId: z.string().min(1, "Escolha o corretor de destino") }).parse(req.body);
    res.json(await usuarioService.reatribuirTodas(req.user!, req.params.id, paraId));
  },
};
