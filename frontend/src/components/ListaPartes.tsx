import { formatarCpf } from "../format";

export interface ParteForm { nome: string; cpf: string }

// Lista editável de pessoas de um lado da negociação (compradores ou vendedores).
export function ListaPartes({ titulo, rotulo, valor, onChange }: {
  titulo: string; rotulo: string; valor: ParteForm[]; onChange: (v: ParteForm[]) => void;
}) {
  const set = (i: number, k: keyof ParteForm, v: string) => onChange(valor.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  return (
    <>
      <h3>{titulo}</h3>
      {valor.map((p, i) => (
        <div className="pr rm" key={i}>
          <input className="input" placeholder="Nome completo" aria-label={`${rotulo} ${i + 1}: nome`} value={p.nome} required
            onChange={(e) => set(i, "nome", e.target.value)} />
          <input className="input" placeholder="CPF (opcional)" inputMode="numeric" aria-label={`${rotulo} ${i + 1}: CPF`} value={p.cpf}
            onChange={(e) => set(i, "cpf", formatarCpf(e.target.value))} />
          {valor.length > 1
            ? <button type="button" className="btn quiet sm x" aria-label={`Remover ${rotulo.toLowerCase()} ${i + 1}`} onClick={() => onChange(valor.filter((_, j) => j !== i))}>✕</button>
            : <span />}
        </div>
      ))}
      <button type="button" className="btn sm" onClick={() => onChange([...valor, { nome: "", cpf: "" }])}>Adicionar {rotulo.toLowerCase()}</button>
    </>
  );
}
