import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api, mensagemDeErro } from "../api/client";
import { useAuth } from "../auth/AuthContext";

export default function TrocarSenha() {
  const { user, carregando, recarregar } = useAuth();
  const nav = useNavigate();
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [conf, setConf] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (carregando) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.trocarSenha) return <Navigate to="/" replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (nova !== conf) return setErro("A confirmação não confere com a nova senha");
    setErro(""); setEnviando(true);
    try {
      await api("/auth/trocar-senha", { body: { senhaAtual: atual, novaSenha: nova } });
      await recarregar();
      nav("/");
    } catch (err) { setErro(mensagemDeErro(err)); }
    finally { setEnviando(false); }
  }

  return (
    <div className="auth">
      <h1>Defina sua senha</h1>
      <p>Você entrou com uma senha provisória. Escolha uma nova para continuar.</p>
      <form className="f" onSubmit={enviar}>
        <div><label htmlFor="a">Senha provisória</label><input className="input" id="a" type="password" autoComplete="current-password" value={atual} onChange={(x) => setAtual(x.target.value)} required /></div>
        <div><label htmlFor="n">Nova senha</label><input className="input" id="n" type="password" autoComplete="new-password" minLength={8} placeholder="Mínimo de 8 caracteres" value={nova} onChange={(x) => setNova(x.target.value)} required /></div>
        <div><label htmlFor="c">Confirme a nova senha</label><input className="input" id="c" type="password" autoComplete="new-password" value={conf} onChange={(x) => setConf(x.target.value)} required /></div>
        {erro && <div className="erro" role="alert">{erro}</div>}
        <button className={`btn pri ${enviando ? "load" : ""}`} disabled={enviando}>Salvar nova senha</button>
      </form>
    </div>
  );
}
