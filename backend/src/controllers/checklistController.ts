import { Request, Response } from "express";
import { z } from "zod";
import { checklistService as svc } from "../services/checklistService";

const nome = z.string().trim().min(2, "Informe o nome").max(120, "Nome muito longo");
const item = z.object({
  nome,
  etapa: z.number().int().min(1, "Etapa inválida").max(5, "Etapa inválida"),
  parte: z.enum(["COMPRADOR", "VENDEDOR", "IMOVEL", "NEGOCIACAO"]),
  obrigatorio: z.boolean(),
  validadeDias: z.number().int().min(1, "A validade deve ser de ao menos 1 dia").max(3650).nullable().optional(),
});
const naoVazio = (d: object) => Object.keys(d).length > 0;

export const checklistController = {
  async listarTipos(req: Request, res: Response) {
    res.json({ tipos: await svc.listarTipos(req.user!) });
  },
  async detalhe(req: Request, res: Response) {
    res.json({ tipo: await svc.detalhe(req.user!, req.params.id) });
  },
  async criarTipo(req: Request, res: Response) {
    const d = z.object({ nome, copiarDeId: z.string().min(1) }).parse(req.body);
    res.status(201).json({ tipo: await svc.criarTipo(req.user!, d) });
  },
  async atualizarTipo(req: Request, res: Response) {
    const d = z.object({ nome: nome.optional(), ativo: z.boolean().optional() }).refine(naoVazio, "Nada para alterar").parse(req.body);
    res.json({ tipo: await svc.atualizarTipo(req.user!, req.params.id, d) });
  },
  async adicionarItem(req: Request, res: Response) {
    res.status(201).json({ tipo: await svc.adicionarItem(req.user!, req.params.id, item.parse(req.body)) });
  },
  async atualizarItem(req: Request, res: Response) {
    const d = item.partial().extend({ ativo: z.boolean().optional() }).refine(naoVazio, "Nada para alterar").parse(req.body);
    res.json({ tipo: await svc.atualizarItem(req.user!, req.params.itemId, d) });
  },
  async restaurar(req: Request, res: Response) {
    res.json({ tipo: await svc.restaurarPadrao(req.user!, req.params.id) });
  },
};
