import { Request, Response } from "express";
import { tipoService } from "../services/tipoService";

export const tipoController = {
  async listar(req: Request, res: Response) {
    res.json({ tipos: await tipoService.listar(req.user!) });
  },
};
