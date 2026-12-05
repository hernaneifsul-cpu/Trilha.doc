import { PapelUsuario } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; nome: string; imobiliariaId: string; papel: PapelUsuario; trocarSenha: boolean };
    }
  }
}
export {};
