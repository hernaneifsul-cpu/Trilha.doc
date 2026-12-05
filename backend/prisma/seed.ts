import { PrismaClient } from "@prisma/client";
import { ETAPAS } from "../src/domain/checklistPadrao";

const db = new PrismaClient();

// As etapas da trilha são globais. Os tipos e checklists nascem por imobiliária, no cadastro.
async function main() {
  for (const [i, nome] of ETAPAS.entries())
    await db.modeloEtapa.upsert({ where: { ordem: i + 1 }, update: { nome }, create: { ordem: i + 1, nome } });
  console.log("Seed concluído: etapas da trilha.");
}
main().finally(() => db.$disconnect());
