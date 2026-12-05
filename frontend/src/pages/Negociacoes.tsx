import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, mensagemDeErro } from "../api/client";
import { ETAPAS, NegociacaoResumo } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { MiniTrilha, PrazoStatus } from "../components/Indicadores";
import { Select } from "../components/Select";

const nomes = (n: NegociacaoResumo, papel: string) => n.partes.filter((p) => p.papel === papel).map((p) => p.nome).join(" e ");

export default function Negociacoes() {
  const { user } = useAuth();
  const [etapa, setEtapa] = useState(0);
  const [lista, setLista] = useState<NegociacaoResumo[] | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    setLista(null); setErro("");
    api<{ negociacoes: NegociacaoResumo[] }>(`/negociacoes${etapa ? `?etapa=${etapa}` : ""}`)
      .then((r) => ativo && setLista(r.negociacoes))
      .catch((e) => ativo && setErro(mensagemDeErro(e)));
    return () => { ativo = false; };
  }, [etapa]);

  return (
    <>
      <div className="ph">
        <div>
          <h1>Negociações</h1>
          <p>{lista ? `${lista.length} em andamento` : "Carregando…"}{user?.papel === "GESTOR" && " · visão do gestor (somente leitura)"}</p>
        </div>
        <div className="ctas">
        <Select rotulo="Filtrar por etapa" valor={etapa} onChange={setEtapa}
          opcoes={[{ valor: 0, rotulo: "Todas as etapas" }, ...ETAPAS.slice(0, 5).map((n, i) => ({ valor: i + 1, rotulo: n }))]} />
        {user?.papel === "CORRETOR" && <Link className="btn pri" to="/negociacoes/nova">Nova negociação</Link>}
        </div>
      </div>

      <div className="lr h"><span>Imóvel e partes</span><span>Etapa</span><span>Prazo</span><span>Responsável</span></div>
      {erro && <div className="erro" style={{ marginTop: 16 }} role="alert">{erro}</div>}
      {lista?.length === 0 && <p className="lead" style={{ paddingTop: 24 }}>{etapa ? "Nenhuma negociação nesta etapa." : "Ainda não há negociações em andamento."}</p>}
      {lista?.map((n) => (
        <Link key={n.id} className="lr" to={`/negociacoes/${n.id}`}>
          <div><b>{n.imovel.endereco}</b><span className="small">{nomes(n, "COMPRADOR")} · {nomes(n, "VENDEDOR")}</span></div>
          <div><MiniTrilha etapa={n.etapaAtual} /><span className="small">{n.etapaNome}</span></div>
          <PrazoStatus situacao={n.situacaoPrazo} />
          <span className="small">{n.responsavel.nome}</span>
        </Link>
      ))}
    </>
  );
}
