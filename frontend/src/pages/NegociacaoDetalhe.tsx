import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, mensagemDeErro } from "../api/client";
import { ETAPAS, Item, NegociacaoDetalhe as Detalhe } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Checklist } from "../components/Checklist";
import { DlgArquivo, DlgConfirmar, DlgEmissao, DlgItem, DlgMotivo, DlgReatribuir } from "../components/Dialogos";
import { useToast } from "../components/Toast";
import { gerarPdfExemplo } from "../demo/pdfExemplo";
import { Trilha } from "../components/Trilha";
import { dataCurta, dataHora, hojeIso, mascararCpf, plural } from "../format";

type Dlg = { t: "arquivo" | "rejeitar" | "emissao" | "dispensar"; item: Item } | { t: "avancar" | "cancelar" | "reatribuir" | "avulso" };
type Resp = { negociacao: Detalhe };
// Atalho de demonstração (some com VITE_MODO_DEMO=false no frontend/.env).
const MODO_DEMO = import.meta.env.VITE_MODO_DEMO !== "false";
const classeEvento = (t: string) => (["ITEM_REJEITADO", "NEGOCIACAO_CANCELADA"].includes(t) ? "bad" : ["ITEM_APROVADO", "ETAPA_AVANCADA"].includes(t) ? "ok" : t === "NOTA_ADICIONADA" ? "nota" : "");

export default function NegociacaoDetalhe() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [n, setN] = useState<Detalhe | null>(null);
  const [erro, setErro] = useState("");
  const [ver, setVer] = useState(0);
  const [dlg, setDlg] = useState<Dlg | null>(null);
  const [nota, setNota] = useState("");
  const [progresso, setProgresso] = useState<string | null>(null);

  useEffect(() => {
    api<Resp>(`/negociacoes/${id}`).then((r) => { setN(r.negociacao); setVer(r.negociacao.etapaAtual); }).catch((e) => setErro(mensagemDeErro(e)));
  }, [id]);

  if (erro) return <><div className="erro" role="alert">{erro}</div><p className="alt"><Link to="/negociacoes">Voltar para as negociações</Link></p></>;
  if (!n) return <p className="lead">Carregando…</p>;

  const base = `/negociacoes/${n.id}`;
  const corretor = user?.papel === "CORRETOR";
  const ativa = n.status === "EM_ANDAMENTO";
  const editavel = corretor && ativa && ver === n.etapaAtual;
  const itens = n.itens.filter((i) => i.etapa === ver);
  const resolvido = (i: Item) => i.status === "APROVADO" || i.status === "DISPENSADO";
  const pend = itens.filter((i) => i.obrigatorio && !resolvido(i));
  const aprovados = itens.filter(resolvido).length;
  const datas: Record<number, string> = {};
  n.etapas.forEach((e) => { if (e.concluidaEm) datas[e.ordem] = dataCurta(e.concluidaEm); });

  const aplicar = (r: Resp, msg: string, irParaAtual = false) => { setN(r.negociacao); if (irParaAtual) setVer(r.negociacao.etapaAtual); toast(msg); };
  // Ação direta (sem janela): erro vira aviso.
  const rapida = async (f: () => Promise<Resp>, msg: string, ir = false) => {
    try { aplicar(await f(), msg, ir); } catch (e) { toast(mensagemDeErro(e)); }
  };
  // Ação de janela: erro fica dentro da janela; sucesso fecha.
  const viaJanela = (f: () => Promise<Resp>, msg: string, ir = false) => async () => { aplicar(await f(), msg, ir); setDlg(null); };
  const post = (caminho: string, body?: unknown) => () => api<Resp>(`${base}${caminho}`, { method: "POST", body });

  // Anexa um PDF de exemplo em todos os documentos que ainda aceitam arquivo (pendentes e rejeitados).
  // Usa o mesmo envio de sempre, então vale todas as regras e cada envio entra no histórico.
  async function anexarExemplos() {
    const alvo = n!.itens.filter((i) => i.status === "PENDENTE" || i.status === "REJEITADO");
    if (!alvo.length) return toast("Não há documentos aguardando arquivo");
    let atual = n!;
    try {
      for (const [k, i] of alvo.entries()) {
        setProgresso(`${k + 1} de ${alvo.length}`);
        const fd = new FormData();
        fd.append("arquivo", gerarPdfExemplo(i.nome));
        if (i.validadeDias) fd.append("dataEmissao", hojeIso());
        atual = (await api<Resp>(`${base}/itens/${i.id}/arquivos`, { body: fd })).negociacao;
      }
      toast(`${plural(alvo.length, "documento recebeu", "documentos receberam")} o PDF de exemplo`);
    } catch (e) { toast(mensagemDeErro(e)); }
    finally { setN(atual); setProgresso(null); }
  }

  const lead = !ativa ? (n.status === "CONCLUIDA" ? "Negociação concluída." : "Negociação cancelada.")
    : ver < n.etapaAtual ? "Etapa concluída. Os documentos ficam disponíveis para consulta."
    : ver > n.etapaAtual ? "Etapa ainda não iniciada. Estes são os documentos que serão exigidos."
    : pend.length ? `Faltam ${plural(pend.length, "documento obrigatório", "documentos obrigatórios")} para liberar a próxima etapa.` : "Tudo pronto nesta etapa. Você já pode avançar.";

  return (
    <div className="layout">
      <Trilha etapaAtual={n.etapaAtual} ver={ver} datas={datas} onVer={setVer} />

      <section>
        <p className="crumb"><Link to="/negociacoes">Negociações</Link> / {n.imovel.endereco} · {n.tipo.nome}</p>
        {n.status === "CANCELADA" && <div className="banner"><b>Negociação cancelada.</b> {n.motivoCancelamento}</div>}
        <h1 className="t">{ETAPAS[ver - 1]}</h1>
        <p className="lead">{lead}</p>
        <div className="strip">{itens.map((i) => <i key={i.id} title={i.nome} className={i.status === "APROVADO" ? "ok" : i.status === "ENVIADO" ? "br" : i.status === "REJEITADO" ? "bad" : ""} />)}</div>
        <div className="legend"><span className="small">{aprovados} de {itens.length} resolvidos</span><span className="small">Etapa {ver} de 6</span></div>
        {editavel && ver < 6 && (pend.length
          ? <div className="msg"><b>{plural(pend.length, "item obrigatório impede", "itens obrigatórios impedem")} o avanço.</b> Aprove-os para continuar.</div>
          : <div className="msg ok">Documentos obrigatórios resolvidos.</div>)}

        <Checklist itens={itens} negId={n.id} editavel={editavel} acoes={{
          onEnviar: (item) => setDlg({ t: "arquivo", item }),
          onRejeitar: (item) => setDlg({ t: "rejeitar", item }),
          onEmissao: (item) => setDlg({ t: "emissao", item }),
          onAprovar: (item) => rapida(post(`/itens/${item.id}/aprovar`), "Documento aprovado"),
          onDispensar: (item) => setDlg({ t: "dispensar", item }),
          onReativar: (item) => rapida(post(`/itens/${item.id}/reativar`), "Dispensa desfeita"),
        }} />

        {corretor && ativa && (
          <div className="hdr">
            <div className="ctas">
              <button className="btn quiet" onClick={() => setDlg({ t: "cancelar" })}>Cancelar negociação</button>
              <button className="btn" onClick={() => setDlg({ t: "avulso" })}>Adicionar documento</button>
              {MODO_DEMO && n.itens.some((i) => i.status === "PENDENTE" || i.status === "REJEITADO") &&
                <button className={`btn ${progresso ? "load" : ""}`} disabled={!!progresso} onClick={anexarExemplos}>{progresso ? `Anexando ${progresso}` : "Anexar PDF de exemplo a todos"}</button>}
              {n.etapaAtual > 1 && <button className="btn" onClick={() => rapida(post("/retornar"), "Etapa retornada", true)}>Retornar à etapa anterior</button>}
            </div>
            {n.etapaAtual < 6 && <button className="btn pri" disabled={ver !== n.etapaAtual || pend.length > 0} onClick={() => setDlg({ t: "avancar" })}>Avançar para {ETAPAS[n.etapaAtual]}</button>}
          </div>
        )}
      </section>

      <aside className="side">
        <section>
          <h2>Responsável</h2>
          <div className="pp"><span>{n.responsavel.nome}</span>
            {user?.papel === "GESTOR" && ativa && <button className="btn sm" onClick={() => setDlg({ t: "reatribuir" })}>Reatribuir</button>}</div>
        </section>
        <section>
          <h2>Partes</h2>
          {n.partes.map((p) => (
            <div className="pp" key={p.pessoaId + p.papel}>
              <span>{p.nome}<br /><span className="small">{p.papel === "COMPRADOR" ? "Comprador" : "Vendedor"}</span></span>
              <span className="small">{mascararCpf(p.cpf)}</span>
            </div>
          ))}
        </section>
        <section>
          <h2>Histórico</h2>
          <ul className="log">
            {n.historico.map((e) => (
              <li key={e.id} className={classeEvento(e.tipo)}><div>{e.descricao}</div><span className="small">{e.autor}{e.autorAtivo === false ? " (inativo)" : ""} · {dataHora(e.criadoEm)}</span></li>
            ))}
          </ul>
          {corretor && (
            <form className="nt" onSubmit={(e) => { e.preventDefault(); if (nota.trim()) rapida(post("/notas", { texto: nota.trim() }), "Observação registrada").then(() => setNota("")); }}>
              <input className="input" placeholder="Registrar observação" aria-label="Observação" value={nota} onChange={(e) => setNota(e.target.value)} />
              <button className="btn">Registrar</button>
            </form>
          )}
        </section>
      </aside>

      {dlg?.t === "arquivo" && <DlgArquivo item={dlg.item} onFechar={() => setDlg(null)} onConfirmar={async (file, data) => {
        const fd = new FormData(); fd.append("arquivo", file); if (data) fd.append("dataEmissao", data);
        await viaJanela(() => api<Resp>(`${base}/itens/${dlg.item.id}/arquivos`, { body: fd }), "Arquivo enviado")();
      }} />}
      {dlg?.t === "emissao" && <DlgEmissao item={dlg.item} onFechar={() => setDlg(null)}
        onConfirmar={(d) => viaJanela(() => api<Resp>(`${base}/itens/${dlg.item.id}/emissao`, { method: "PATCH", body: { dataEmissao: d } }), "Data atualizada")()} />}
      {dlg?.t === "rejeitar" && <DlgMotivo titulo={dlg.item.status === "APROVADO" ? "Revogar aprovação" : "Rejeitar documento"} texto={dlg.item.nome}
        rotulo={dlg.item.status === "APROVADO" ? "Revogar" : "Rejeitar"} minimo={3} onFechar={() => setDlg(null)}
        onConfirmar={(m) => viaJanela(post(`/itens/${dlg.item.id}/rejeitar`, { motivo: m }), "Documento rejeitado")()} />}
      {dlg?.t === "dispensar" && <DlgMotivo titulo="Dispensar documento" texto={dlg.item.nome} rotulo="Dispensar" minimo={3} perigo={false} onFechar={() => setDlg(null)}
        onConfirmar={(m) => viaJanela(post(`/itens/${dlg.item.id}/dispensar`, { motivo: m }), "Documento dispensado")()} />}
      {dlg?.t === "avulso" && <DlgItem descricao="Vale só para esta negociação. O checklist do tipo não muda." onFechar={() => setDlg(null)}
        onConfirmar={(d) => viaJanela(() => api<Resp>(`${base}/itens`, { body: d }), "Documento adicionado")()} />}
      {dlg?.t === "avancar" && <DlgConfirmar titulo={`Avançar para ${ETAPAS[n.etapaAtual]}`} rotulo="Avançar etapa" onFechar={() => setDlg(null)}
        texto="A mudança é registrada no histórico com data e hora. Você pode retornar à etapa anterior depois."
        onConfirmar={viaJanela(post("/avancar"), "Etapa avançada", true)} />}
      {dlg?.t === "cancelar" && <DlgMotivo titulo="Cancelar esta negociação?" rotulo="Cancelar negociação" minimo={5} onFechar={() => setDlg(null)}
        texto="Ela não será excluída, apenas marcada como cancelada. O motivo é obrigatório."
        onConfirmar={(m) => viaJanela(post("/cancelar", { motivo: m }), "Negociação cancelada")()} />}
      {dlg?.t === "reatribuir" && <DlgReatribuir atualId={n.responsavel.id} onFechar={() => setDlg(null)}
        onConfirmar={(rid) => viaJanela(post("/responsavel", { responsavelId: rid }), "Negociação reatribuída")()} />}
    </div>
  );
}
