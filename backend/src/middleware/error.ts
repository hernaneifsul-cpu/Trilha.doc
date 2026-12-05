import { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError)
    return res.status(400).json({ erro: "Dados inválidos", campos: err.flatten().fieldErrors });
  if (err instanceof AppError) return res.status(err.status).json({ erro: err.message, codigo: err.code });
  // Erros do leitor de JSON (corpo malformado) são do cliente, não do servidor.
  if (err?.type === "entity.parse.failed") return res.status(400).json({ erro: "O corpo da requisição não é um JSON válido" });
  if (err?.code === "LIMIT_FILE_SIZE") return res.status(413).json({ erro: "O arquivo excede o limite de 10 MB" });
  if (err?.name === "MulterError") return res.status(400).json({ erro: "Não foi possível ler o arquivo enviado" });
  console.error(err);
  res.status(500).json({ erro: "Erro interno. Tente novamente." });
};
