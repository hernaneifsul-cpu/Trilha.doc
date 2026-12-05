import { useCallback, useEffect, useState } from "react";
import { api, mensagemDeErro } from "../api/client";
import { Usuario } from "../api/types";
import { DlgConfirmar, DlgCorretor, DlgReatribuirLote } from "../components/Dialogos";
import { useToast } from "../components/Toast";
import { plural } from "../format";

type Dlg = { t: "novo" } | { t: "lote" | "desativar"; u: Usuario };

export default function Equipe() {
  const toast = useToast();
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null);
  const [erro, setErro] = useState("");
  const [dlg, setDlg] = useState<Dlg | null>(null);

  const carregar = useCallback(async () => {
    try { setUsuarios((await api<{ usuarios: Usuario[] }>("/usuarios")).usuarios); }
    catch (e) { setErro(mensagemDeErro(e)); }
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const alterarAtivo = (u: Usuario, ativo: boolean) => api(`/usuarios/${u.id}`, { method: "PATCH", body: { ativo } });
  const reativar = async (u: Usuario) => {
    try { await alterarAtivo(u, true); await carregar(); toast(`${u.nome} foi reativado`); } catch (e) { toast(mensagemDeErro(e)); }
  };

  const status = (u: Usuario) => u.papel === "GESTOR" ? "Gestor" : u.ativo === false ? "Inativo" : u.trocarSenha ? "Aguardando o primeiro acesso" : "Corretor";

  return (
    <>
      <div className="ph">
        <div><h1>Equipe</h1><p>Somente o gestor cria e desativa contas de corretor.</p></div>
        <button className="btn pri" onClick={() => setDlg({ t: "novo" })}>Novo corretor</button>
      </div>

      {erro && <div className="erro" role="alert">{erro}</div>}
      {!erro && !usuarios && <p className="lead">Carregando…</p>}
      {usuarios && (
        <>
          <div className="lr h eq ac"><span>Nome</span><span>E-mail</span><span>Negociações ativas</span><span /></div>
          {usuarios.map((u) => (
            <div className={`lr eq ac ${u.ativo === false ? "off" : ""}`} key={u.id}>
              <div><b>{u.nome}</b><span className="small">{status(u)}</span></div>
              <span>{u.email}</span>
              <span>{u.papel === "CORRETOR" ? u.negociacoesAtivas ?? 0 : <span className="small">—</span>}</span>
              <div className="act">
                {u.papel === "CORRETOR" && u.ativo !== false && ((u.negociacoesAtivas ?? 0) > 0
                  ? <button className="btn sm" onClick={() => setDlg({ t: "lote", u })}>Reatribuir negociações</button>
                  : <button className="btn sm quiet" onClick={() => setDlg({ t: "desativar", u })}>Desativar</button>)}
                {u.papel === "CORRETOR" && u.ativo === false && <button className="btn sm" onClick={() => reativar(u)}>Reativar</button>}
              </div>
            </div>
          ))}
        </>
      )}

      {dlg?.t === "novo" && <DlgCorretor onFechar={() => setDlg(null)} onConfirmar={async (d) => {
        await api("/usuarios", { body: d });
        await carregar(); setDlg(null); toast("Conta de corretor criada");
      }} />}
      {dlg?.t === "lote" && <DlgReatribuirLote nome={dlg.u.nome} total={dlg.u.negociacoesAtivas ?? 0}
        destinos={(usuarios ?? []).filter((x) => x.papel === "CORRETOR" && x.ativo !== false && x.id !== dlg.u.id)} onFechar={() => setDlg(null)}
        onConfirmar={async (paraId) => {
          const r = await api<{ movidas: number }>(`/usuarios/${dlg.u.id}/reatribuir`, { body: { paraId } });
          await carregar(); setDlg(null); toast(`${plural(r.movidas, "negociação reatribuída", "negociações reatribuídas")}`);
        }} />}
      {dlg?.t === "desativar" && <DlgConfirmar titulo={`Desativar ${dlg.u.nome}?`} rotulo="Desativar conta" onFechar={() => setDlg(null)}
        texto="O acesso é cortado na hora. O nome continua nos históricos como autor, e você pode reativar a conta depois."
        onConfirmar={async () => { await alterarAtivo(dlg.u, false); await carregar(); setDlg(null); toast(`${dlg.u.nome} foi desativado`); }} />}
    </>
  );
}
