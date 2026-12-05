import { Request, Response } from "express";
import { painelService } from "../services/painelService";

export const painelController = {
  async obter(req: Request, res: Response) {
    res.json(await painelService.obter(req.user!));
  },
};
