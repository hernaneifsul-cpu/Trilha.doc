import { Request, Response } from "express";
import { z } from "zod";
import { negociacaoService as svc } from "../services/negociacaoService";

const cpf = z.string().trim().optional()
  .transform((v) => (v ? v.replace(/\D/g, "") : undefined))
  .refine((v) => !v || v.length === 11, "O CPF precisa ter 11 dígitos");
const parte = z.object({ nome: z.string().trim().min(2, "Informe o nome"), cpf });
const id = (req: Request) => req.params.id;

export const negociacaoController = {
  async listar(req: Request, res: Response) {
    const q = z.object({
      etapa: z.coerce.number().int().min(1).max(6).optional(),
      status: z.enum(["EM_ANDAMENTO", "CONCLUIDA", "CANCELADA", "todas"]).default("EM_ANDAMENTO"),
      situacao: z.enum(["EM_DIA", "ATENCAO", "VENCIDO"]).optional(),
    }).parse(req.query);
    res.json({ negociacoes: await svc.listar(req.user!, q) });
  },
  async criar(req: Request, res: Response) {
    const d = z.object({
      endereco: z.string().trim().min(5, "Informe o endereço do imóvel"),
      matricula: z.string().trim().optional(),
      tipoImovel: z.enum(["APARTAMENTO", "CASA", "TERRENO", "OUTRO"]).default("APARTAMENTO"),
      tipoId: z.string().min(1, "Escolha o tipo de negociação"),
      compradores: z.array(parte).min(1, "Informe ao menos um comprador"),
      vendedores: z.array(parte).min(1, "Informe ao menos um vendedor"),
    }).parse(req.body);
    res.status(201).json({ negociacao: await svc.criar(req.user!, d) });
  },
  async detalhe(req: Request, res: Response) {
    res.json({ negociacao: await svc.detalhe(req.user!, id(req)) });
  },
  async avancar(req: Request, res: Response) {
    res.json({ negociacao: await svc.avancar(req.user!, id(req)) });
  },
  async retornar(req: Request, res: Response) {
    res.json({ negociacao: await svc.retornar(req.user!, id(req)) });
  },
  async nota(req: Request, res: Response) {
    const { texto } = z.object({ texto: z.string().trim().min(1, "Escreva a observação").max(2000) }).parse(req.body);
    res.status(201).json({ negociacao: await svc.adicionarNota(req.user!, id(req), texto) });
  },
  async cancelar(req: Request, res: Response) {
    const { motivo } = z.object({ motivo: z.string().trim().min(5, "Informe o motivo do cancelamento") }).parse(req.body);
    res.json({ negociacao: await svc.cancelar(req.user!, id(req), motivo) });
  },
  async reatribuir(req: Request, res: Response) {
    const { responsavelId } = z.object({ responsavelId: z.string().min(1) }).parse(req.body);
    res.json({ negociacao: await svc.reatribuir(req.user!, id(req), responsavelId) });
  },
};
