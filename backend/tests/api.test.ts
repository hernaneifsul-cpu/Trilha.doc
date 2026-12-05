import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";
import { db } from "../src/db";
import { type Agente, criarCorretor, criarImobiliaria, criarNegociacao, diasAtras, enviar, item, negociacaoBase, tipoDe } from "./helpers";

const url = (id: string, resto = "") => `/api/negociacoes/${id}${resto}`;

describe("autenticação e acesso", () => {
  it("cadastro abre a sessão do gestor e e-mail repetido dá 409", async () => {
    const { gestor, email } = await criarImobiliaria();
    const me = await gestor.get("/api/auth/me").expect(200);
    expect(me.body.usuario.papel).toBe("GESTOR");
    await request(app).post("/api/auth/registrar").send({ imobiliaria: "Outra", nome: "Fulano", email, senha: "senha-segura-1" }).expect(409);
  });

  it("login errado dá 401 e a mensagem não revela se o e-mail existe", async () => {
    const { email } = await criarImobiliaria();
    const a = await request(app).post("/api/auth/login").send({ email: "nao-existe@teste.com", senha: "qualquer-coisa" }).expect(401);
    const b = await request(app).post("/api/auth/login").send({ email, senha: "senha-errada-1" }).expect(401);
    expect(b.body.erro).toBe(a.body.erro);
  });

  it("sem login a API responde 401", async () => {
    await request(app).get("/api/negociacoes").expect(401);
    await request(app).get("/api/painel").expect(401);
  });

  it("corretor com senha provisória só acessa a troca de senha", async () => {
    const { gestor, s } = await criarImobiliaria();
    const email = `novo-${s}@teste.com`;
    await gestor.post("/api/usuarios").send({ nome: "Novo", email, senhaProvisoria: "provisoria-1" }).expect(201);
    const c = request.agent(app);
    await c.post("/api/auth/login").send({ email, senha: "provisoria-1" }).expect(200);
    const bloqueado = await c.get("/api/negociacoes").expect(403);
    expect(bloqueado.body.codigo).toBe("TROCAR_SENHA");
    await c.get("/api/auth/me").expect(200);
    await c.post("/api/auth/trocar-senha").send({ senhaAtual: "provisoria-1", novaSenha: "nova-senha-1" }).expect(204);
    await c.get("/api/negociacoes").expect(200);
  });

  it("corretor não acessa equipe nem painel; gestor acessa", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    await c.get("/api/usuarios").expect(403);
    await c.post("/api/usuarios").send({ nome: "X", email: `x-${s}@teste.com`, senhaProvisoria: "provisoria-1" }).expect(403);
    await c.get("/api/painel").expect(403);
    await gestor.get("/api/painel").expect(200);
    const equipe = await gestor.get("/api/usuarios").expect(200);
    expect(equipe.body.usuarios).toHaveLength(2);
  });
});

describe("isolamento de dados", () => {
  it("outra imobiliária e outro corretor recebem 404; o gestor lê mas não escreve", async () => {
    const A = await criarImobiliaria();
    const ana = await criarCorretor(A.gestor, A.s, "ana");
    const caio = await criarCorretor(A.gestor, A.s, "caio");
    const n = await criarNegociacao(ana);

    const B = await criarImobiliaria();
    const bia = await criarCorretor(B.gestor, B.s, "bia");
    for (const quem of [B.gestor, bia, caio]) {
      await quem.get(url(n.id)).expect(404);
      await quem.post(url(n.id, "/notas")).send({ texto: "intruso" }).expect(404);
    }
    const lista = await B.gestor.get("/api/negociacoes").expect(200);
    expect(lista.body.negociacoes).toHaveLength(0);

    await A.gestor.get(url(n.id)).expect(200);
    await A.gestor.post(url(n.id, "/notas")).send({ texto: "gestor escreve?" }).expect(403);
    await A.gestor.post(url(n.id, "/avancar")).expect(403);
  });
});

describe("negociações, etapas e histórico", () => {
  it("criar gera o checklist do tipo, as partes e o primeiro evento", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const fin = (await c.post("/api/negociacoes").send({ ...negociacaoBase(await tipoDe(c, "FINANCIAMENTO")), compradores: [{ nome: "Ana" }, { nome: "Júlia", cpf: "482.019.331-00" }] }).expect(201)).body.negociacao;
    expect(fin.itens).toHaveLength(20);
    expect(fin.partes).toHaveLength(3);
    expect(fin.etapaAtual).toBe(1);
    expect(fin.historico[0].tipo).toBe("NEGOCIACAO_CRIADA");
    const avista = await criarNegociacao(c, "A_VISTA");
    expect(avista.itens).toHaveLength(16);
    expect(avista.itens.filter((i) => i.etapa === 3)).toHaveLength(0);
  });

  it("CPF incompleto, comprador ausente e tipo inválido são recusados", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const base = negociacaoBase(await tipoDe(c));
    await c.post("/api/negociacoes").send({ ...base, compradores: [{ nome: "Ana", cpf: "123" }] }).expect(400);
    await c.post("/api/negociacoes").send({ ...base, compradores: [] }).expect(400);
    await c.post("/api/negociacoes").send({ ...base, tipoId: "nao-existe" }).expect(400);
  });

  it("não avança com item obrigatório pendente; avança e retorna depois de aprovar", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const n = await criarNegociacao(c, "A_VISTA");
    const r = await c.post(url(n.id, "/avancar")).expect(409);
    expect(r.body.codigo).toBe("ITENS_PENDENTES");

    const proposta = item(n, "Proposta");
    await enviar(c, n.id, proposta.id).expect(201);
    await c.post(url(n.id, `/itens/${proposta.id}/aprovar`)).expect(200);
    const depois = (await c.post(url(n.id, "/avancar")).expect(200)).body.negociacao;
    expect(depois.etapaAtual).toBe(2);
    expect(depois.historico.map((e: { tipo: string }) => e.tipo)).toContain("ETAPA_AVANCADA");
    const volta = (await c.post(url(n.id, "/retornar")).expect(200)).body.negociacao;
    expect(volta.etapaAtual).toBe(1);
    await c.post(url(n.id, "/retornar")).expect(409);
  });

  it("cancelar exige motivo, é registrado e bloqueia novas ações", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const n = await criarNegociacao(c);
    await c.post(url(n.id, "/cancelar")).send({ motivo: "" }).expect(400);
    const r = (await c.post(url(n.id, "/cancelar")).send({ motivo: "Comprador desistiu" }).expect(200)).body.negociacao;
    expect(r.status).toBe("CANCELADA");
    expect(r.motivoCancelamento).toBe("Comprador desistiu");
    expect(r.historico[0].tipo).toBe("NEGOCIACAO_CANCELADA");
    await c.post(url(n.id, "/avancar")).expect(409);
    await c.get(url(n.id)).expect(200); // continua consultável
  });

  it("nota fica no histórico com autor; só o gestor reatribui, e o acesso muda junto", async () => {
    const { gestor, s } = await criarImobiliaria();
    const ana = await criarCorretor(gestor, s, "ana");
    const caio = await criarCorretor(gestor, s, "caio");
    const caioId = (await caio.get("/api/auth/me")).body.usuario.id;
    const n = await criarNegociacao(ana);

    const comNota = (await ana.post(url(n.id, "/notas")).send({ texto: "Cliente confirmou visita" }).expect(201)).body.negociacao;
    expect(comNota.historico[0]).toMatchObject({ tipo: "NOTA_ADICIONADA", descricao: "Cliente confirmou visita" });
    expect(comNota.historico[0].autor).toBeTruthy();

    await ana.post(url(n.id, "/responsavel")).send({ responsavelId: caioId }).expect(403);
    const r = (await gestor.post(url(n.id, "/responsavel")).send({ responsavelId: caioId }).expect(200)).body.negociacao;
    expect(r.responsavel.id).toBe(caioId);
    expect(r.historico[0].tipo).toBe("RESPONSAVEL_ALTERADO");
    await ana.get(url(n.id)).expect(404);
    await caio.get(url(n.id)).expect(200);
    await gestor.post(url(n.id, "/responsavel")).send({ responsavelId: caioId }).expect(409); // já é o responsável
  });

  it("o histórico é imutável no banco (UPDATE e DELETE são barrados)", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const n = await criarNegociacao(c);
    const evento = await db.eventoHistorico.findFirstOrThrow({ where: { negociacaoId: n.id } });
    await expect(db.eventoHistorico.update({ where: { id: evento.id }, data: { descricao: "adulterado" } })).rejects.toThrow();
    await expect(db.eventoHistorico.delete({ where: { id: evento.id } })).rejects.toThrow();
    const intacto = await db.eventoHistorico.findUniqueOrThrow({ where: { id: evento.id } });
    expect(intacto.descricao).toBe("Negociação criada");
  });
});

describe("documentos e prazos", () => {
  it("arquivo que não é PDF/JPG/PNG é recusado, mesmo com extensão .pdf", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const n = await criarNegociacao(c);
    const r = await c.post(url(n.id, `/itens/${item(n, "Proposta").id}/arquivos`)).attach("arquivo", Buffer.from("isto nao e um pdf"), "falso.pdf").expect(400);
    expect(r.body.erro).toMatch(/Formato/);
  });

  it("documento com validade exige data de emissão e não aceita data futura", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const n = await criarNegociacao(c);
    const iptu = item(n, "Certidão negativa de IPTU");
    const sem = await enviar(c, n.id, iptu.id).expect(400);
    expect(sem.body.codigo).toBe("EMISSAO_OBRIGATORIA");
    await enviar(c, n.id, iptu.id, diasAtras(-3)).expect(400);
  });

  it("documento vencido não pode ser aprovado; corrigida a data, aprova e o prazo fica em atenção", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const n = await criarNegociacao(c);
    const iptu = item(n, "Certidão negativa de IPTU"); // validade de 30 dias

    await enviar(c, n.id, iptu.id, diasAtras(40)).expect(201);
    const vencido = await c.post(url(n.id, `/itens/${iptu.id}/aprovar`)).expect(409);
    expect(vencido.body.codigo).toBe("DOCUMENTO_VENCIDO");

    await c.patch(url(n.id, `/itens/${iptu.id}/emissao`)).send({ dataEmissao: diasAtras(27) }).expect(200);
    const r = (await c.post(url(n.id, `/itens/${iptu.id}/aprovar`)).expect(200)).body.negociacao;
    const i = r.itens.find((x: { id: string }) => x.id === iptu.id);
    expect(i.status).toBe("APROVADO");
    expect(i.prazo.situacao).toBe("ATENCAO");
    expect(r.situacaoPrazo).toBe("ATENCAO");

    const painel = (await gestor.get("/api/painel").expect(200)).body;
    expect(painel.totais).toMatchObject({ ativas: 1, prazosEmAtencao: 1, prazosVencidos: 0 });
    expect(painel.prazos[0].documento).toBe("Certidão negativa de IPTU");
  });

  it("rejeitar exige motivo, mostra o motivo e permite reenviar", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const n = await criarNegociacao(c);
    const proposta = item(n, "Proposta");
    await enviar(c, n.id, proposta.id).expect(201);
    await c.post(url(n.id, `/itens/${proposta.id}/rejeitar`)).send({}).expect(400);
    const r = (await c.post(url(n.id, `/itens/${proposta.id}/rejeitar`)).send({ motivo: "Falta assinatura" }).expect(200)).body.negociacao;
    const i = r.itens.find((x: { id: string }) => x.id === proposta.id);
    expect(i).toMatchObject({ status: "REJEITADO", motivoRejeicao: "Falta assinatura" });
    await enviar(c, n.id, proposta.id).expect(201); // reenvio
  });

  it("o arquivo só pode ser baixado por quem tem acesso à negociação", async () => {
    const A = await criarImobiliaria();
    const ana = await criarCorretor(A.gestor, A.s, "ana");
    const n = await criarNegociacao(ana);
    const proposta = item(n, "Proposta");
    const enviado = (await enviar(ana, n.id, proposta.id).expect(201)).body.negociacao;
    const arq = enviado.itens.find((x: { id: string }) => x.id === proposta.id).arquivos[0];
    const caminho = url(n.id, `/itens/${proposta.id}/arquivos/${arq.id}`);

    const ok = await ana.get(caminho).expect(200);
    expect(ok.headers["content-type"]).toContain("application/pdf");
    await A.gestor.get(caminho).expect(200);
    const B = await criarImobiliaria();
    await B.gestor.get(caminho).expect(404);
    expect(JSON.stringify(enviado)).not.toContain("storage"); // o caminho interno não vaza na API
  });
});

describe("tipos de negociação por imobiliária", () => {
  it("cada imobiliária nasce com os três tipos de fábrica e seus checklists", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const r = await c.get("/api/tipos-negociacao").expect(200);
    expect(r.body.tipos).toHaveLength(3);
    expect(r.body.tipos.map((t: { totalItens: number }) => t.totalItens).sort((a: number, b: number) => a - b)).toEqual([16, 20, 22]);
  });

  it("tipo de outra imobiliária é recusado, e cada uma lista só os seus", async () => {
    const A = await criarImobiliaria();
    const ana = await criarCorretor(A.gestor, A.s, "ana");
    const B = await criarImobiliaria();
    const bia = await criarCorretor(B.gestor, B.s, "bia");
    const tipoA = await tipoDe(ana);
    const tipoB = await tipoDe(bia);
    expect(tipoA).not.toBe(tipoB);
    await bia.post("/api/negociacoes").send(negociacaoBase(tipoA)).expect(400);
    await bia.post("/api/negociacoes").send(negociacaoBase(tipoB)).expect(201);
  });
});

describe("checklists editáveis pelo gestor", () => {
  type T = { id: string; nome: string; ativo: boolean; totalItens: number };
  type I = { id: string; nome: string; ativo: boolean; validadeDias: number | null };
  const listar = async (g: Agente) => (await g.get("/api/checklists/tipos").expect(200)).body.tipos as T[];
  const achar = (tipos: { id: string; nome: string }[], trecho: string) => tipos.find((t) => t.nome.includes(trecho))!;
  const detalhe = async (g: Agente, id: string) => (await g.get(`/api/checklists/tipos/${id}`).expect(200)).body.tipo as { itens: I[] };

  it("só o gestor acessa; o corretor recebe 403", async () => {
    const { gestor, s } = await criarImobiliaria();
    const ana = await criarCorretor(gestor, s, "ana");
    await ana.get("/api/checklists/tipos").expect(403);
    await ana.post("/api/checklists/tipos").send({ nome: "Permuta", copiarDeId: "x" }).expect(403);
    expect(await listar(gestor)).toHaveLength(3);
  });

  it("cria um tipo por cópia, acrescenta um documento e o corretor passa a usá-lo", async () => {
    const { gestor, s } = await criarImobiliaria();
    const ana = await criarCorretor(gestor, s, "ana");
    const avista = achar(await listar(gestor), "à vista");
    const novo = (await gestor.post("/api/checklists/tipos").send({ nome: "Permuta", copiarDeId: avista.id }).expect(201)).body.tipo;
    expect(novo.itens).toHaveLength(16);
    const comItem = (await gestor.post(`/api/checklists/tipos/${novo.id}/itens`).send({ nome: "Termo de permuta", etapa: 2, parte: "NEGOCIACAO", obrigatorio: true }).expect(201)).body.tipo;
    expect(comItem.itens).toHaveLength(17);
    const lista = (await ana.get("/api/tipos-negociacao").expect(200)).body.tipos;
    expect(achar(lista, "Permuta").totalItens).toBe(17);
    const n = (await ana.post("/api/negociacoes").send(negociacaoBase(novo.id)).expect(201)).body.negociacao;
    expect(n.itens).toHaveLength(17);
  });

  it("a alteração vale só para negociações novas", async () => {
    const { gestor, s } = await criarImobiliaria();
    const ana = await criarCorretor(gestor, s, "ana");
    const velha = await criarNegociacao(ana, "A_VISTA");
    expect(velha.itens).toHaveLength(16);
    const avista = achar(await listar(gestor), "à vista");
    const condominio = (await detalhe(gestor, avista.id)).itens.find((i) => i.nome.startsWith("Declaração de quitação"))!;
    await gestor.patch(`/api/checklists/itens/${condominio.id}`).send({ ativo: false }).expect(200);
    expect((await criarNegociacao(ana, "A_VISTA")).itens).toHaveLength(15);
    const relida = (await ana.get(`/api/negociacoes/${velha.id}`).expect(200)).body.negociacao;
    expect(relida.itens).toHaveLength(16);
  });

  it("nome repetido dá 409, o último tipo ativo não sai e tipo inativo não recebe negociações", async () => {
    const { gestor, s } = await criarImobiliaria();
    const ana = await criarCorretor(gestor, s, "ana");
    const tipos = await listar(gestor);
    await gestor.patch(`/api/checklists/tipos/${tipos[0].id}`).send({ nome: tipos[1].nome }).expect(409);
    await gestor.patch(`/api/checklists/tipos/${tipos[0].id}`).send({ ativo: false }).expect(200);
    await gestor.patch(`/api/checklists/tipos/${tipos[1].id}`).send({ ativo: false }).expect(200);
    await gestor.patch(`/api/checklists/tipos/${tipos[2].id}`).send({ ativo: false }).expect(409);
    await ana.post("/api/negociacoes").send(negociacaoBase(tipos[0].id)).expect(400);
    expect((await ana.get("/api/tipos-negociacao").expect(200)).body.tipos).toHaveLength(1);
  });

  it("restaurar padrão desfaz as edições de um tipo de fábrica, mas não existe para tipos criados", async () => {
    const { gestor } = await criarImobiliaria();
    const avista = achar(await listar(gestor), "à vista");
    const iptu = (await detalhe(gestor, avista.id)).itens.find((i) => i.nome.startsWith("Certidão negativa de IPTU"))!;
    await gestor.patch(`/api/checklists/itens/${iptu.id}`).send({ validadeDias: 5 }).expect(200);
    await gestor.post(`/api/checklists/tipos/${avista.id}/itens`).send({ nome: "Documento extra", etapa: 3, parte: "IMOVEL", obrigatorio: true }).expect(201);

    const r = (await gestor.post(`/api/checklists/tipos/${avista.id}/restaurar`).expect(200)).body.tipo as { itens: I[] };
    const ativos = r.itens.filter((i) => i.ativo);
    expect(ativos).toHaveLength(16);
    expect(ativos.find((i) => i.nome.startsWith("Certidão negativa de IPTU"))!.validadeDias).toBe(30);
    expect(r.itens.find((i) => i.nome === "Documento extra")!.ativo).toBe(false);

    const permuta = (await gestor.post("/api/checklists/tipos").send({ nome: "Permuta", copiarDeId: avista.id }).expect(201)).body.tipo;
    await gestor.post(`/api/checklists/tipos/${permuta.id}/restaurar`).expect(409);
  });

  it("o gestor de outra imobiliária não alcança os tipos nem os itens (404)", async () => {
    const A = await criarImobiliaria();
    const B = await criarImobiliaria();
    const tipoA = (await listar(A.gestor))[0];
    const itemA = (await detalhe(A.gestor, tipoA.id)).itens[0];
    await B.gestor.get(`/api/checklists/tipos/${tipoA.id}`).expect(404);
    await B.gestor.patch(`/api/checklists/tipos/${tipoA.id}`).send({ nome: "Invasor" }).expect(404);
    await B.gestor.patch(`/api/checklists/itens/${itemA.id}`).send({ ativo: false }).expect(404);
    await B.gestor.post(`/api/checklists/tipos/${tipoA.id}/itens`).send({ nome: "Extra", etapa: 2, parte: "IMOVEL", obrigatorio: true }).expect(404);
    await B.gestor.post(`/api/checklists/tipos/${tipoA.id}/restaurar`).expect(404);
    await B.gestor.post("/api/checklists/tipos").send({ nome: "Cópia indevida", copiarDeId: tipoA.id }).expect(400);
  });
});

describe("exceções na negociação: documento avulso e dispensa", () => {
  const avulso = { nome: "Termo especial do cartório", etapa: 1, parte: "NEGOCIACAO", obrigatorio: true };

  it("o documento avulso vale só para a negociação e passa a bloquear o avanço", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const n = await criarNegociacao(c, "A_VISTA");
    const outra = await criarNegociacao(c, "A_VISTA");

    const r = (await c.post(url(n.id, "/itens")).send(avulso).expect(201)).body.negociacao;
    expect(r.itens).toHaveLength(17);
    expect(r.itens.find((i: { nome: string }) => i.nome === avulso.nome).avulso).toBe(true);
    expect(r.historico[0].tipo).toBe("ITEM_ADICIONADO");
    await c.post(url(n.id, "/itens")).send(avulso).expect(409);
    expect((await c.get(url(outra.id)).expect(200)).body.negociacao.itens).toHaveLength(16);

    const proposta = item(n, "Proposta");
    await enviar(c, n.id, proposta.id).expect(201);
    await c.post(url(n.id, `/itens/${proposta.id}/aprovar`)).expect(200);
    await c.post(url(n.id, "/avancar")).expect(409); // o avulso obrigatório ainda está pendente
    const novo = r.itens.find((i: { nome: string }) => i.nome === avulso.nome);
    await enviar(c, n.id, novo.id).expect(201);
    await c.post(url(n.id, `/itens/${novo.id}/aprovar`)).expect(200);
    await c.post(url(n.id, "/avancar")).expect(200);
  });

  it("a dispensa exige motivo, libera o avanço, fica no histórico e pode ser desfeita", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const n = await criarNegociacao(c, "A_VISTA");
    const proposta = item(n, "Proposta");

    await c.post(url(n.id, `/itens/${proposta.id}/dispensar`)).send({}).expect(400);
    const d = (await c.post(url(n.id, `/itens/${proposta.id}/dispensar`)).send({ motivo: "Proposta verbal registrada em ata" }).expect(200)).body.negociacao;
    const i = d.itens.find((x: { id: string }) => x.id === proposta.id);
    expect(i).toMatchObject({ status: "DISPENSADO", motivoDispensa: "Proposta verbal registrada em ata" });
    expect(d.historico[0].tipo).toBe("ITEM_DISPENSADO");
    expect(d.historico[0].descricao).toContain("Proposta verbal registrada em ata");

    await enviar(c, n.id, proposta.id).expect(409); // dispensado não recebe arquivo
    expect((await c.post(url(n.id, "/avancar")).expect(200)).body.negociacao.etapaAtual).toBe(2); // conta como resolvido

    await c.post(url(n.id, `/itens/${proposta.id}/reativar`)).expect(200);
    await c.post(url(n.id, `/itens/${proposta.id}/reativar`)).expect(409); // já não está dispensado
    await c.post(url(n.id, "/retornar")).expect(200);
    await c.post(url(n.id, "/avancar")).expect(409); // pendente de novo
  });

  it("documento aprovado não é dispensado direto; gestor e outro corretor não dispensam", async () => {
    const { gestor, s } = await criarImobiliaria();
    const ana = await criarCorretor(gestor, s, "ana");
    const caio = await criarCorretor(gestor, s, "caio");
    const n = await criarNegociacao(ana, "A_VISTA");
    const proposta = item(n, "Proposta");
    await enviar(ana, n.id, proposta.id).expect(201);
    await ana.post(url(n.id, `/itens/${proposta.id}/aprovar`)).expect(200);

    await ana.post(url(n.id, `/itens/${proposta.id}/dispensar`)).send({ motivo: "teste de aprovado" }).expect(409);
    const outro = item(n, "Certidão negativa de IPTU");
    await gestor.post(url(n.id, `/itens/${outro.id}/dispensar`)).send({ motivo: "gestor tenta" }).expect(403);
    await caio.post(url(n.id, `/itens/${outro.id}/dispensar`)).send({ motivo: "outro corretor" }).expect(404);
    await caio.post(url(n.id, "/itens")).send(avulso).expect(404);
    await gestor.post(url(n.id, "/itens")).send(avulso).expect(403);
  });

  it("o dispensado sai do alerta de prazo e entra na contagem do painel", async () => {
    const { gestor, s } = await criarImobiliaria();
    const c = await criarCorretor(gestor, s, "ana");
    const n = await criarNegociacao(c);
    const iptu = item(n, "Certidão negativa de IPTU");
    await enviar(c, n.id, iptu.id, diasAtras(27)).expect(201);
    expect((await c.get(url(n.id)).expect(200)).body.negociacao.situacaoPrazo).toBe("ATENCAO");
    expect((await gestor.get("/api/painel").expect(200)).body.prazos).toHaveLength(1);

    const d = (await c.post(url(n.id, `/itens/${iptu.id}/dispensar`)).send({ motivo: "Prefeitura emite direto no cartório" }).expect(200)).body.negociacao;
    expect(d.situacaoPrazo).toBeNull();
    expect(d.itens.find((i: { id: string }) => i.id === iptu.id).prazo.situacao).toBeNull();

    const painel = (await gestor.get("/api/painel").expect(200)).body;
    expect(painel.prazos).toHaveLength(0);
    expect(painel.carga.find((x: { nome: string }) => x.nome === "ana").dispensas).toBe(1);
  });
});

describe("desativar corretor", () => {
  const idDe = async (c: Agente) => (await c.get("/api/auth/me")).body.usuario.id as string;

  it("só desativa depois de reatribuir as negociações em andamento, e o acesso cai na hora", async () => {
    const { gestor, s } = await criarImobiliaria();
    const ana = await criarCorretor(gestor, s, "ana");
    const caio = await criarCorretor(gestor, s, "caio");
    const anaId = await idDe(ana);
    const caioId = await idDe(caio);
    const n1 = await criarNegociacao(ana);
    await criarNegociacao(ana);
    const cancelada = await criarNegociacao(ana);
    await ana.post(url(cancelada.id, "/cancelar")).send({ motivo: "Comprador desistiu" }).expect(200);

    const equipe = (await gestor.get("/api/usuarios").expect(200)).body.usuarios as { id: string; negociacoesAtivas: number }[];
    expect(equipe.find((u) => u.id === anaId)!.negociacoesAtivas).toBe(2);
    const bloqueio = await gestor.patch(`/api/usuarios/${anaId}`).send({ ativo: false }).expect(409);
    expect(bloqueio.body.codigo).toBe("NEGOCIACOES_ATIVAS");

    const lote = await gestor.post(`/api/usuarios/${anaId}/reatribuir`).send({ paraId: caioId }).expect(200);
    expect(lote.body.movidas).toBe(2); // a cancelada fica como está
    const detalhe = (await caio.get(url(n1.id)).expect(200)).body.negociacao;
    expect(detalhe.historico[0]).toMatchObject({ tipo: "RESPONSAVEL_ALTERADO" });
    expect((await caio.get("/api/negociacoes").expect(200)).body.negociacoes).toHaveLength(2);

    await gestor.patch(`/api/usuarios/${anaId}`).send({ ativo: false }).expect(200);
    await ana.get("/api/negociacoes").expect(401); // a sessão dela deixou de valer
    await request(app).post("/api/auth/login").send({ email: `corretor-ana-${s}@teste.com`, senha: "nova-senha-1" }).expect(401);

    // ela continua como autora do que fez, marcada como inativa
    const h = (await gestor.get(url(n1.id)).expect(200)).body.negociacao.historico as { autor: string; autorAtivo: boolean }[];
    expect(h.find((e) => e.autor === "ana")!.autorAtivo).toBe(false);
  });

  it("reativar devolve o acesso; destino inativo ou o próprio corretor é recusado", async () => {
    const { gestor, s } = await criarImobiliaria();
    const ana = await criarCorretor(gestor, s, "ana");
    const caio = await criarCorretor(gestor, s, "caio");
    const anaId = await idDe(ana);
    const caioId = await idDe(caio);
    await gestor.patch(`/api/usuarios/${anaId}`).send({ ativo: false }).expect(200);
    await gestor.post(`/api/usuarios/${caioId}/reatribuir`).send({ paraId: anaId }).expect(400); // destino inativo
    await gestor.post(`/api/usuarios/${caioId}/reatribuir`).send({ paraId: caioId }).expect(409); // mesmo corretor

    await gestor.patch(`/api/usuarios/${anaId}`).send({ ativo: true }).expect(200);
    await request(app).post("/api/auth/login").send({ email: `corretor-ana-${s}@teste.com`, senha: "nova-senha-1" }).expect(200);
  });

  it("o gestor não se desativa, só corretores são desativados e só o gestor da própria imobiliária age", async () => {
    const A = await criarImobiliaria();
    const ana = await criarCorretor(A.gestor, A.s, "ana");
    const anaId = await idDe(ana);
    const gestorId = await idDe(A.gestor);
    await A.gestor.patch(`/api/usuarios/${gestorId}`).send({ ativo: false }).expect(409);
    await ana.patch(`/api/usuarios/${anaId}`).send({ ativo: false }).expect(403);
    await ana.post(`/api/usuarios/${anaId}/reatribuir`).send({ paraId: gestorId }).expect(403);

    const B = await criarImobiliaria();
    await B.gestor.patch(`/api/usuarios/${anaId}`).send({ ativo: false }).expect(404);
    await B.gestor.post(`/api/usuarios/${anaId}/reatribuir`).send({ paraId: gestorId }).expect(404);
    await A.gestor.patch(`/api/usuarios/${anaId}`).send({ ativo: "talvez" }).expect(400);
  });
});
