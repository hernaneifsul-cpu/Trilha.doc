import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, mensagemDeErro } from "../api/client";
import { PainelDados } from "../api/types";
import { plural } from "../format";

const SITUACAO = { NO_LIMITE: "No limite da faixa", NA_FAIXA: "Na faixa ideal", COM_FOLGA: "Com folga" };

function Barra({ nome, apoio, valor, max, destaque }: { nome: string; apoio?: string; valor: number; max: number; destaque?: boolean }) {
  return (
    <div className="br">
      <span>{nome}{apoio && <><br /><span className="small">{apoio}</span></>}</span>
      <div className={`bar ${destaque ? "hi" : ""}`} role="img" aria-label={`${nome}: ${valor}`}><i style={{ width: `${(valor / max) * 100}%` }} /></div>
      <b>{valor}</b>
    </div>
  );
}

export default function Painel() {
  const [d, setD] = useState<PainelDados | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => { api<PainelDados>("/painel").then(setD).catch((e) => setErro(mensagemDeErro(e))); }, []);

  if (erro) return <div className="erro" role="alert">{erro}</div>;
  if (!d) return <p className="lead">Carregando…</p>;

  const maxCarga = Math.max(d.faixaCarga.max + 2, ...d.carga.map((c) => c.ativas));
  const maxEtapa = Math.max(1, ...d.porEtapa.map((e) => e.total));

  return (
    <>
      <div className="ph"><div><h1>Painel da equipe</h1><p>Visão geral das negociações em andamento.</p></div></div>

      <div className="stats">
        <div><div className="nm">{d.totais.ativas}</div><span className="small">negociações ativas</span></div>
        <div><div className="nm" style={{ color: d.totais.prazosEmAtencao ? "var(--warn)" : undefined }}>{d.totais.prazosEmAtencao}</div><span className="small">documentos com prazo em atenção</span></div>
        <div><div className="nm" style={{ color: d.totais.prazosVencidos ? "var(--bad)" : undefined }}>{d.totais.prazosVencidos}</div><span className="small">documentos vencidos</span></div>
      </div>

      <div className="cols">
        <section>
          <h2>Carga por corretor</h2>
          {d.carga.length === 0 && <p className="small">Ainda não há corretores. Crie um na tela Equipe.</p>}
          {d.carga.map((c) => <Barra key={c.id} nome={c.nome} apoio={`${SITUACAO[c.situacao]}${c.dispensas ? ` · ${plural(c.dispensas, "documento dispensado", "documentos dispensados")}` : ""}`} valor={c.ativas} max={maxCarga} destaque={c.situacao === "NO_LIMITE"} />)}
          <p className="small" style={{ marginTop: 10 }}>Faixa ideal: de {d.faixaCarga.min} a {d.faixaCarga.max} negociações por corretor.</p>
        </section>
        <section>
          <h2>Negociações por etapa</h2>
          {d.porEtapa.map((e) => <Barra key={e.etapa} nome={e.nome} valor={e.total} max={maxEtapa} />)}
        </section>
      </div>

      <section style={{ marginTop: 56 }}>
        <h2 className="sub">Prazos que pedem atenção</h2>
        {d.prazos.length === 0
          ? <p className="lead">Nenhum documento vencido ou perto de vencer.</p>
          : <>
              <div className="lr h c3"><span>Documento e imóvel</span><span>Corretor</span><span>Prazo</span></div>
              {d.prazos.map((p, i) => (
                <Link key={i} className="lr c3" to={`/negociacoes/${p.negociacaoId}`}>
                  <div><b>{p.documento}</b><span className="small">{p.imovel}</span></div>
                  <span>{p.responsavel}</span>
                  {p.situacao === "VENCIDO"
                    ? <span className="st bad">Vencido há {plural(-p.diasRestantes, "dia", "dias")}</span>
                    : <span className="st warn">{p.diasRestantes === 0 ? "Vence hoje" : `Vence em ${plural(p.diasRestantes, "dia", "dias")}`}</span>}
                </Link>
              ))}
            </>}
      </section>
    </>
  );
}
