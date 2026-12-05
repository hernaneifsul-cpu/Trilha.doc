import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { mensagemDeErro } from "../api/client";

interface Props {
  titulo: string; descricao?: string; rotulo: string; perigo?: boolean;
  onConfirmar: () => Promise<void>; onFechar: () => void; children?: ReactNode;
}

// Janela de confirmação: controla envio, carregamento e erro. Quem abre decide quando desmontar.
export function Modal({ titulo, descricao, rotulo, perigo, onConfirmar, onFechar, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(""); setEnviando(true);
    try { await onConfirmar(); }
    catch (err) { setErro(mensagemDeErro(err)); setEnviando(false); }
  }

  return (
    <dialog ref={ref} onClose={onFechar}>
      <form onSubmit={enviar}>
        <h2>{titulo}</h2>
        {descricao && <p style={{ color: "var(--ink2)" }}>{descricao}</p>}
        {children && <div className="f" style={{ marginTop: 16 }}>{children}</div>}
        {erro && <div className="erro" style={{ marginTop: 14 }} role="alert">{erro}</div>}
        <div className="da">
          <button type="button" className="btn quiet" onClick={onFechar}>Voltar</button>
          <button className={`btn ${perigo ? "dg" : "pri"} ${enviando ? "load" : ""}`} disabled={enviando}>{rotulo}</button>
        </div>
      </form>
    </dialog>
  );
}
