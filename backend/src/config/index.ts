import "dotenv/config";
import { z } from "zod";

const env = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16, "JWT_SECRET precisa ter ao menos 16 caracteres"),
  PORT: z.coerce.number().default(3333),
  WEB_ORIGIN: z.string().default("http://localhost:5173"),
  NODE_ENV: z.string().default("development"),
  UPLOAD_DIR: z.string().default("./storage"),
  ALERTA_DIAS: z.coerce.number().default(7),
}).parse(process.env);

export const config = {
  ...env,
  isProd: env.NODE_ENV === "production",
  sessaoHoras: 8,
};
