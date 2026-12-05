import { CSSProperties, useRef } from "react";
import { Link } from "react-router-dom";
import { useReveal } from "../hooks/useReveal";

const atraso = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

const ETAPAS = [
  ["Proposta aceita", "Ponto de partida"], ["Reunião de documentos", "Checklist por tipo"], ["Análise bancária", "Laudo e crédito"],
  ["Assinatura", "Contrato"], ["Registro em cartório", "ITBI e matrícula"], ["Concluída", ""],
];
const DIFERENCIAIS = [
  ["Checklist por tipo de negociação", "Financiamento, FGTS ou à vista: cada tipo já nasce com a lista certa de documentos, por etapa e por parte."],
  ["Prazos que avisam", "Certidões próximas do vencimento ficam em amarelo, e as vencidas em vermelho, antes de travarem o registro."],
  ["Histórico que não se apaga", "Todo envio, aprovação e mudança de etapa fica registrado com autor, data e hora."],
];

export default function Landing() {
  const raiz = useRef<HTMLDivElement>(null);
  useReveal(raiz);

  return (
    <div className="landing" ref={raiz}>
      <div className="hero">
        <h1 className="rv">Cada negociação, do aceite ao registro, em uma trilha só.</h1>
        <p className="rv" style={atraso(0.15)}>O Trilha.Doc reúne documentos, prazos e histórico de cada venda em um só lugar, para sua imobiliária parar de depender de planilhas e grupos de conversa.</p>
        <div className="ctas rv" style={atraso(0.3)}>
          <Link className="btn pri lg" to="/cadastro">Criar conta da imobiliária</Link>
          <Link className="btn lg" to="/login">Entrar</Link>
        </div>
      </div>

      <div className="tr" aria-label="Etapas da trilha">
        {ETAPAS.map(([nome, apoio], i) => (
          <div key={nome} className={`${i === 1 ? "c " : ""}rv`} style={atraso(i * 0.12)}>
            <b>{nome}</b>{apoio && <span className="small">{apoio}</span>}
          </div>
        ))}
      </div>

      <div className="two">
        <h2 className="rv">Feito para quem acompanha de 7 a 12 negociações ao mesmo tempo.</h2>
        <div className="rv" style={atraso(0.15)}>
          <p>Depois que a proposta é aceita, começa a parte que atrasa: documento esquecido, certidão vencida, banco pedindo mais uma via. Hoje isso mora em planilhas, pastas de e-mail e grupos de conversa.</p>
          <p>O Trilha.Doc foi pensado para imobiliárias pequenas e médias. O corretor sabe o que falta em cada negociação, e o gestor enxerga a carga da equipe sem pedir relatório.</p>
        </div>
      </div>

      <div className="cards">
        {DIFERENCIAIS.map(([titulo, texto], i) => (
          <div key={titulo} className="rv" style={atraso(i * 0.14)}>
            <i />
            <div><b>{titulo}</b><span>{texto}</span></div>
          </div>
        ))}
      </div>

      <p className="foot rv">Trilha.Doc · Gestão de negociações imobiliárias</p>
    </div>
  );
}
