import { SituacaoPrazo } from "../api/types";

// Mini-trilha: losangos pretos nas etapas feitas, amarelo na atual.
export function MiniTrilha({ etapa }: { etapa: number }) {
  return (
    <div className="mt" aria-hidden="true">
      {[1, 2, 3, 4, 5, 6].map((k) => <i key={k} className={k < etapa ? "d" : k === etapa ? "c" : ""} />)}
    </div>
  );
}

export function PrazoStatus({ situacao }: { situacao: SituacaoPrazo | null }) {
  if (!situacao) return <span className="small">Sem alertas</span>;
  const [cls, texto] = { EM_DIA: ["ok", "Em dia"], ATENCAO: ["warn", "Prazo em atenção"], VENCIDO: ["bad", "Prazo vencido"] }[situacao];
  return <span className={`st ${cls}`}>{texto}</span>;
}
