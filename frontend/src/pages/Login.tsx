import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { mensagemDeErro } from "../api/client";
import { useAuth } from "../auth/AuthContext";

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(""); setEnviando(true);
    try { await login(email, senha); nav("/"); }
    catch (err) { setErro(mensagemDeErro(err)); }
    finally { setEnviando(false); }
  }

  return (
    <div className="auth">
      <h1>Entrar</h1>
      <p>Acesse as negociações da sua imobiliária.</p>
      <form className="f" onSubmit={enviar}>
        <div><label htmlFor="e">E-mail</label><input className="input" id="e" type="email" autoComplete="username" value={email} onChange={(x) => setEmail(x.target.value)} required /></div>
        <div><label htmlFor="s">Senha</label><input className="input" id="s" type="password" autoComplete="current-password" value={senha} onChange={(x) => setSenha(x.target.value)} required /></div>
        {erro && <div className="erro" role="alert">{erro}</div>}
        <button className={`btn pri ${enviando ? "load" : ""}`} disabled={enviando}>Entrar</button>
      </form>
      <p className="alt">Sua imobiliária ainda não tem conta? <Link to="/cadastro">Criar conta</Link></p>
    </div>
  );
}
