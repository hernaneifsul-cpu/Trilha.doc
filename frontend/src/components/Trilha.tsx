import { ETAPAS } from "../api/types";

interface Props { etapaAtual: number; ver: number; datas: Record<number, string>; onVer: (k: number) => void }

// Eixo da trilha: losangos pretos nas etapas feitas, amarelo na atual.
export function Trilha({ etapaAtual, ver, datas, onVer }: Props) {
  return (
    <ol className="rail" aria-label="Trilha da negociação">
      {ETAPAS.map((nome, i) => {
        const k = i + 1;
        const c = k < etapaAtual ? "done" : k === etapaAtual ? "cur" : "";
        return (
          <li key={k} className={`${c} ${k === ver ? "ver" : ""}`}>
            <button onClick={() => onVer(k)} aria-current={k === ver ? "step" : undefined}>
              <span className="mk" />
              <span><b>{nome}</b><span className="small">{k < etapaAtual ? datas[k] ?? "" : k === etapaAtual ? "Etapa atual" : ""}</span></span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
