import { Item, ParteChecklist } from "../api/types";
import { dataCivil, plural } from "../format";

const PARTES: ParteChecklist[] = ["COMPRADOR", "VENDEDOR", "IMOVEL", "NEGOCIACAO"];
const ROTULO: Record<ParteChecklist, string> = { COMPRADOR: "Comprador", VENDEDOR: "Vendedor", IMOVEL: "Imóvel", NEGOCIACAO: "Negociação" };
const STATUS = { PENDENTE: ["", "Pendente"], ENVIADO: ["br", "Enviado"], APROVADO: ["ok", "Aprovado"], REJEITADO: ["bad", "Rejeitado"], DISPENSADO: ["", "Dispensado"] } as const;

function Prazo({ i }: { i: Item }) {
  if (i.status === "DISPENSADO") return <span className="small">Dispensado</span>;
  if (!i.validadeDias) return <span className="small">Sem validade</span>;
  const { situacao, diasRestantes: d, vencimento } = i.prazo;
  if (!situacao || d === null) return <span className="small">Aguardando emissão</span>;
  const [cls, txt] = situacao === "VENCIDO" ? ["bad", `Vencido há ${plural(-d, "dia", "dias")}`]
    : situacao === "ATENCAO" ? ["warn", d === 0 ? "Vence hoje" : `Vence em ${plural(d, "dia", "dias")}`] : ["ok", "Em dia"];
  return <><span className={`st ${cls}`}>{txt}</span><span className="small">até {dataCivil(vencimento!)}</span></>;
}

export interface Acoes {
  onEnviar(i: Item): void; onAprovar(i: Item): void; onRejeitar(i: Item): void; onEmissao(i: Item): void;
  onDispensar(i: Item): void; onReativar(i: Item): void;
}

export function Checklist({ itens, negId, editavel, acoes }: { itens: Item[]; negId: string; editavel: boolean; acoes: Acoes }) {
  if (!itens.length) return <p className="lead" style={{ paddingTop: 20 }}>Nenhum documento é exigido nesta etapa.</p>;
  return (
    <>
      {PARTES.filter((p) => itens.some((i) => i.parte === p)).map((p) => (
        <div className="grp" key={p}>
          <h3>{ROTULO[p]}</h3>
          {itens.filter((i) => i.parte === p).map((i) => (
            <div className="row" key={i.id}>
              <div className="r-main">
                <b>{i.nome}{!i.obrigatorio && <span className="small"> (opcional)</span>}{i.avulso && <span className="small"> (avulso)</span>}</b>
                <div className="r-meta">
                  <span className={`st ${STATUS[i.status][0]}`}>{STATUS[i.status][1]}</span>
                  <Prazo i={i} />
                </div>
                {i.status === "REJEITADO" && i.motivoRejeicao && <span className="motivo">{i.motivoRejeicao}</span>}
                {i.status === "DISPENSADO" && i.motivoDispensa && <span className="small" style={{ display: "block" }}>Motivo da dispensa: {i.motivoDispensa}</span>}
                {i.arquivos.length > 0 && (
                  <div className="arq">
                    {i.arquivos.slice(0, 3).map((a) => (
                      <a key={a.id} href={`/api/negociacoes/${negId}/itens/${i.id}/arquivos/${a.id}`} target="_blank" rel="noreferrer">{a.nomeOriginal}</a>
                    ))}
                  </div>
                )}
              </div>
              <div className="act">
                {editavel && i.status === "PENDENTE" && <button className="btn sm" onClick={() => acoes.onEnviar(i)}>Enviar arquivo</button>}
                {editavel && i.status === "REJEITADO" && <button className="btn sm" onClick={() => acoes.onEnviar(i)}>Reenviar</button>}
                {editavel && i.status === "ENVIADO" && <>
                  {i.validadeDias && <button className="btn sm quiet" onClick={() => acoes.onEmissao(i)}>Alterar data</button>}
                  <button className="btn sm" onClick={() => acoes.onRejeitar(i)}>Rejeitar</button>
                  <button className="btn sm pri" onClick={() => acoes.onAprovar(i)}>Aprovar</button>
                </>}
                {editavel && i.status === "APROVADO" && <button className="btn sm quiet" onClick={() => acoes.onRejeitar(i)}>Revogar</button>}
                {editavel && ["PENDENTE", "ENVIADO", "REJEITADO"].includes(i.status) && <button className="btn sm quiet" onClick={() => acoes.onDispensar(i)}>Dispensar</button>}
                {editavel && i.status === "DISPENSADO" && <button className="btn sm" onClick={() => acoes.onReativar(i)}>Desfazer dispensa</button>}
              </div>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
