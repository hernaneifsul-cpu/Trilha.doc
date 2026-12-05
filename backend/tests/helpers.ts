import request from "supertest";
import { app } from "../src/app";

export type Agente = ReturnType<typeof request.agent>;
const DIA = 86_400_000;

export const sufixo = () => Math.random().toString(36).slice(2, 8);
export const diasAtras = (n: number) => new Date(Date.now() - n * DIA).toLocaleDateString("sv-SE");
export const pdf = () => Buffer.from("%PDF-1.4\n% teste\n");

// Tipos de fábrica de cada imobiliária (o nome é a única forma de achá-los, pois o id é gerado).
const NOME_DO_TIPO = { FINANCIAMENTO: "financiamento", FGTS: "FGTS", A_VISTA: "à vista" } as const;
export type ChaveTipo = keyof typeof NOME_DO_TIPO;

export async function tipoDe(c: Agente, chave: ChaveTipo = "FINANCIAMENTO") {
  const r = await c.get("/api/tipos-negociacao").expect(200);
  const t = r.body.tipos.find((x: { nome: string }) => x.nome.includes(NOME_DO_TIPO[chave]));
  if (!t) throw new Error(`Tipo não encontrado: ${chave}`);
  return t.id as string;
}

export const negociacaoBase = (tipoId: string) => ({
  endereco: "Apto 1, Rua Teste, 100", tipoId,
  compradores: [{ nome: "Ana Comprador" }], vendedores: [{ nome: "Beto Vendedor" }],
});

// Cria uma imobiliária nova (com gestor logado). Cada teste usa a sua: não há interferência entre eles.
export async function criarImobiliaria() {
  const s = sufixo();
  const email = `gestor-${s}@teste.com`;
  const gestor = request.agent(app);
  await gestor.post("/api/auth/registrar").send({ imobiliaria: `Imob ${s}`, nome: "Gestor Teste", email, senha: "senha-segura-1" }).expect(201);
  return { gestor, email, s };
}

// Corretor já com senha definitiva e sessão aberta.
export async function criarCorretor(gestor: Agente, s: string, nome: string) {
  const email = `corretor-${nome}-${s}@teste.com`;
  await gestor.post("/api/usuarios").send({ nome, email, senhaProvisoria: "provisoria-1" }).expect(201);
  const c = request.agent(app);
  await c.post("/api/auth/login").send({ email, senha: "provisoria-1" }).expect(200);
  await c.post("/api/auth/trocar-senha").send({ senhaAtual: "provisoria-1", novaSenha: "nova-senha-1" }).expect(204);
  return c;
}

export async function criarNegociacao(corretor: Agente, chave: ChaveTipo = "FINANCIAMENTO") {
  const r = await corretor.post("/api/negociacoes").send(negociacaoBase(await tipoDe(corretor, chave))).expect(201);
  return r.body.negociacao as { id: string; itens: { id: string; nome: string; etapa: number }[] };
}

export const item = (n: { itens: { id: string; nome: string }[] }, prefixo: string) => {
  const i = n.itens.find((x) => x.nome.startsWith(prefixo));
  if (!i) throw new Error(`Item não encontrado: ${prefixo}`);
  return i;
};

export const enviar = (c: Agente, negId: string, itemId: string, dataEmissao?: string) => {
  const r = c.post(`/api/negociacoes/${negId}/itens/${itemId}/arquivos`).attach("arquivo", pdf(), "documento.pdf");
  return dataEmissao ? r.field("dataEmissao", dataEmissao) : r;
};
