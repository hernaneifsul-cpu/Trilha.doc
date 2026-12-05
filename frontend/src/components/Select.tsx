import { KeyboardEvent, useEffect, useId, useRef, useState } from "react";

export interface Opcao<T> { valor: T; rotulo: string }

// Seletor próprio (no lugar do <select> nativo): segue o tema claro/escuro e funciona só com teclado.
export function Select<T extends string | number>({ valor, opcoes, onChange, rotulo }: {
  valor: T; opcoes: Opcao<T>[]; onChange: (v: T) => void; rotulo: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const id = useId();
  const atual = Math.max(0, opcoes.findIndex((o) => o.valor === valor));

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  const abrir = () => { setAtivo(atual); setAberto(true); };
  const escolher = (i: number) => { onChange(opcoes[i].valor); setAberto(false); };

  function tecla(e: KeyboardEvent) {
    if (!aberto) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); abrir(); }
      return;
    }
    if (e.key === "Escape" || e.key === "Tab") setAberto(false);
    else if (e.key === "ArrowDown") { e.preventDefault(); setAtivo((a) => Math.min(a + 1, opcoes.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAtivo((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolher(ativo); }
  }

  return (
    <div className="sel" ref={raiz}>
      <button type="button" className="sel-btn" aria-label={rotulo} aria-haspopup="listbox" aria-expanded={aberto}
        aria-controls={id} onClick={() => (aberto ? setAberto(false) : abrir())} onKeyDown={tecla}>
        <span>{opcoes[atual].rotulo}</span>
        <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
      {aberto && (
        <ul className="sel-list" role="listbox" id={id}>
          {opcoes.map((o, i) => (
            <li key={o.valor} role="option" aria-selected={o.valor === valor} data-ativo={i === ativo} className="sel-opt"
              onMouseEnter={() => setAtivo(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(i)}>
              {o.rotulo}{o.valor === valor && <span aria-hidden="true">✓</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
