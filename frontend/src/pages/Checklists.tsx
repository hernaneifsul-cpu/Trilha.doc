import { useCallback, useEffect, useState } from "react";
import { api, mensagemDeErro } from "../api/client";
import { ETAPAS, ModeloItemDto, ParteChecklist, TipoDetalhe, TipoLista } from "../api/types";
import { DlgConfirmar, DlgItem, DlgNome, DlgTipoNovo } from "../components/Dialogos";
import { useToast } from "../components/Toast";

const PARTE: Record<ParteChecklist, string> = { COMPRADOR: "Comprador", VENDEDOR: "Vendedor", IMOVEL: "Imóvel", NEGOCIACAO: "Negociação" };
type Dlg = { t: "novo" } | { t: "nome" } | { t: "item"; item?: ModeloItemDto } | { t: "restaurar" } | { t: "estado" };
type Resp = { tipo: TipoDetalhe };

export default function Checklists() {
  const toast = useToast();
  const [tipos, setTipos] = useState<TipoLista[] | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [det, setDet] = useState<TipoDetalhe | null>(null);
  const [erro, setErro] = useState("");
  const [dlg, setDlg] = useState<Dlg | null>(null);

  const recarregar = useCallback(async () => {
    const r = await api<{ tipos: TipoLista[] }>("/checklists/tipos");
    setTipos(r.tipos);
    return r.tipos;
  }, []);

  useEffect(() => { recarregar().then((l) => setSelId((s) => s ?? l[0]?.id ?? null)).catch((e) => setErro(mensagemDeErro(e))); }, [recarregar]);
  useEffect(() => {
    if (!selId) return;
    setDet(null);
    api<Resp>(`/checklists/tipos/${selId}`).then((r) => setDet(r.tipo)).catch((e) => setErro(mensagemDeErro(e)));
  }, [selId]);

  // Depois de qualquer alteração: atualiza o tipo aberto e a lista do lado.
  const aplicar = async (r: Resp, msg: string) => { setDet(r.tipo); setSelId(r.tipo.id); await recarregar(); toast(msg); };
  const viaJanela = (f: () => Promise<Resp>, msg: string) => async () => { await aplicar(await f(), msg); setDlg(null); };
  const rapida = async (f: () => Promise<Resp>, msg: string) => { try { await aplicar(await f(), msg); } catch (e) { toast(mensagemDeErro(e)); } };
  const patch = (caminho: string, body: unknown) => () => api<Resp>(caminho, { method: "PATCH", body });

  if (erro) return <div className="erro" role="alert">{erro}</div>;
  if (!tipos) return <p className="lead">Carregando…</p>;

  const grupos = det ? [1, 2, 3, 4, 5].map((e) => ({ etapa: e, itens: det.itens.filter((i) => i.etapa === e) })).filter((g) => g.itens.length) : [];

  return (
    <>
      <div className="ph"><div><h1>Checklists</h1><p>Os tipos de negociação da sua imobiliária e os documentos exigidos em cada um.</p></div></div>
      <div className="chk">
        <aside>
          <div className="tps">
            {tipos.map((t) => (
              <button key={t.id} className={`tp ${t.id === selId ? "on" : ""} ${t.ativo ? "" : "off"}`} onClick={() => setSelId(t.id)}>
                <span>{t.nome}</span><span className="small">{t.ativo ? t.totalItens : "inativo"}</span>
              </button>
            ))}
          </div>
          <button className="btn" style={{ marginTop: 16 }} onClick={() => setDlg({ t: "novo" })}>Novo tipo</button>
        </aside>

        <section>
          {!det ? <p className="lead">Carregando…</p> : (
            <>
              <div className="ch-head">
                <div>
                  <h1>{det.nome}</h1>
                  <div className="tags">
                    <span className={`st ${det.ativo ? "ok" : ""}`}>{det.ativo ? "Ativo" : "Inativo"}</span>
                    {det.padrao && <span className="st">De fábrica</span>}
                  </div>
                </div>
                <div className="ctas">
                  <button className="btn" onClick={() => setDlg({ t: "nome" })}>Renomear</button>
                  {det.padrao && <button className="btn" onClick={() => setDlg({ t: "restaurar" })}>Restaurar padrão</button>}
                  <button className="btn" onClick={() => (det.ativo ? setDlg({ t: "estado" }) : rapida(patch(`/checklists/tipos/${det.id}`, { ativo: true }), "Tipo ativado"))}>{det.ativo ? "Desativar" : "Ativar"}</button>
                  <button className="btn pri" onClick={() => setDlg({ t: "item" })}>Adicionar documento</button>
                </div>
              </div>
              <p className="small" style={{ marginBottom: 12 }}>As alterações valem só para negociações novas. As que já estão em andamento mantêm o checklist com que nasceram.</p>

              {grupos.map((g) => (
                <div className="grp" key={g.etapa}>
                  <h3>{ETAPAS[g.etapa - 1]}</h3>
                  {g.itens.map((i) => (
                    <div className={`row ${i.ativo ? "" : "inativo"}`} key={i.id}>
                      <div className="r-main">
                        <b>{i.nome}</b>
                        <div className="r-meta"><span className="small">{PARTE[i.parte]} · {i.validadeDias ? `validade de ${i.validadeDias} dias` : "sem validade"} · {i.obrigatorio ? "obrigatório" : "opcional"}{i.ativo ? "" : " · desativado"}</span></div>
                      </div>
                      <div className="act">
                        <button className="btn sm quiet" onClick={() => setDlg({ t: "item", item: i })}>Editar</button>
                        <button className="btn sm" onClick={() => rapida(patch(`/checklists/itens/${i.id}`, { ativo: !i.ativo }), i.ativo ? "Documento desativado" : "Documento reativado")}>{i.ativo ? "Desativar" : "Reativar"}</button>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </>
          )}
        </section>
      </div>

      {dlg?.t === "novo" && <DlgTipoNovo tipos={tipos} onFechar={() => setDlg(null)}
        onConfirmar={(nome, copiarDeId) => viaJanela(() => api<Resp>("/checklists/tipos", { body: { nome, copiarDeId } }), "Tipo criado")()} />}
      {dlg?.t === "nome" && det && <DlgNome atual={det.nome} onFechar={() => setDlg(null)}
        onConfirmar={(nome) => viaJanela(patch(`/checklists/tipos/${det.id}`, { nome }), "Tipo renomeado")()} />}
      {dlg?.t === "item" && det && <DlgItem item={dlg.item} onFechar={() => setDlg(null)}
        onConfirmar={(d) => viaJanela(dlg.item ? patch(`/checklists/itens/${dlg.item.id}`, d) : () => api<Resp>(`/checklists/tipos/${det.id}/itens`, { body: d }), dlg.item ? "Documento atualizado" : "Documento adicionado")()} />}
      {dlg?.t === "estado" && det && <DlgConfirmar titulo="Desativar este tipo?" rotulo="Desativar tipo" onFechar={() => setDlg(null)}
        texto="Ele deixa de aparecer ao criar negociações. As negociações que já existem não mudam, e você pode ativá-lo de novo."
        onConfirmar={viaJanela(patch(`/checklists/tipos/${det.id}`, { ativo: false }), "Tipo desativado")} />}
      {dlg?.t === "restaurar" && det && <DlgConfirmar titulo="Restaurar o padrão?" rotulo="Restaurar padrão" onFechar={() => setDlg(null)}
        texto="Os documentos de fábrica voltam como eram, e os que você acrescentou ficam desativados. Negociações em andamento não mudam."
        onConfirmar={viaJanela(() => api<Resp>(`/checklists/tipos/${det.id}/restaurar`, { method: "POST", body: {} }), "Padrão restaurado")} />}
    </>
  );
}
