import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { itemService as svc } from "../services/itemService";

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a data no formato AAAA-MM-DD");
const p = (req: Request) => [req.params.id, req.params.itemId] as const;

export const itemController = {
  async enviar(req: Request, res: Response) {
    const { dataEmissao } = z.object({ dataEmissao: data.optional() }).parse(req.body ?? {});
    // O multer decodifica o nome como latin1; recodifica para UTF-8 (acentos).
    const file = req.file && { buffer: req.file.buffer, originalname: Buffer.from(req.file.originalname, "latin1").toString("utf8") };
    res.status(201).json({ negociacao: await svc.enviar(req.user!, ...p(req), file, dataEmissao) });
  },
  async emissao(req: Request, res: Response) {
    const { dataEmissao } = z.object({ dataEmissao: data }).parse(req.body);
    res.json({ negociacao: await svc.definirEmissao(req.user!, ...p(req), dataEmissao) });
  },
  async aprovar(req: Request, res: Response) {
    res.json({ negociacao: await svc.aprovar(req.user!, ...p(req)) });
  },
  async rejeitar(req: Request, res: Response) {
    const { motivo } = z.object({ motivo: z.string().trim().min(3, "Informe o motivo da rejeição") }).parse(req.body);
    res.json({ negociacao: await svc.rejeitar(req.user!, ...p(req), motivo) });
  },
  async dispensar(req: Request, res: Response) {
    const { motivo } = z.object({ motivo: z.string().trim().min(3, "Informe o motivo da dispensa") }).parse(req.body);
    res.json({ negociacao: await svc.dispensar(req.user!, ...p(req), motivo) });
  },
  async reativar(req: Request, res: Response) {
    res.json({ negociacao: await svc.reativar(req.user!, ...p(req)) });
  },
  async avulso(req: Request, res: Response) {
    const d = z.object({
      nome: z.string().trim().min(2, "Informe o nome do documento").max(120, "Nome muito longo"),
      etapa: z.number().int().min(1, "Etapa inválida").max(5, "Etapa inválida"),
      parte: z.enum(["COMPRADOR", "VENDEDOR", "IMOVEL", "NEGOCIACAO"]),
      obrigatorio: z.boolean(),
      validadeDias: z.number().int().min(1, "A validade deve ser de ao menos 1 dia").max(3650).nullable().optional(),
    }).parse(req.body);
    res.status(201).json({ negociacao: await svc.adicionarAvulso(req.user!, req.params.id, d) });
  },
  async baixar(req: Request, res: Response, next: NextFunction) {
    const a = await svc.arquivo(req.user!, ...p(req), req.params.arquivoId);
    res.type(a.mimeType).setHeader("X-Content-Type-Options", "nosniff");
    res.download(a.caminhoAbsoluto, a.nomeOriginal, (err) => err && !res.headersSent && next(err));
  },
};
