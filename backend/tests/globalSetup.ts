import { execSync } from "child_process";
import { PrismaClient } from "@prisma/client";

export default async function setup() {
  const url = process.env.DATABASE_URL ?? "";
  // Trava de segurança: nunca roda contra o banco de desenvolvimento.
  if (!/_test(\?|$)/.test(url)) throw new Error("DATABASE_URL de teste precisa apontar para um banco cujo nome termina em _test (veja .env.test.example).");

  execSync("npx prisma migrate deploy", { stdio: "inherit", env: process.env });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env: process.env });

  // Começa limpo (mantém as etapas da trilha). TRUNCATE não dispara o trigger do histórico.
  const db = new PrismaClient();
  await db.$executeRawUnsafe(
    'TRUNCATE "EventoHistorico","Arquivo","NegociacaoItem","NegociacaoEtapa","NegociacaoParte","Negociacao","ModeloItem","TipoNegocio","Pessoa","Imovel","Usuario","Imobiliaria" CASCADE',
  );
  await db.$disconnect();
}
