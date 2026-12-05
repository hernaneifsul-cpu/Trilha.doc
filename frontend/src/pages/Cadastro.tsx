import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { mensagemDeErro } from "../api/client";
import { useAuth } from "../auth/AuthContext";

export default function Cadastro() {
  const { user, registrar } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ imobiliaria: "", nome: "", email: "", senha: "" });
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const campo = (k: keyof typeof f) => ({ value: f[k], onChange: (x: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: x.target.value }), required: true });

  if (user) return <Navigate to="/" replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(""); setEnviando(true);
    try { await registrar(f); nav("/"); }
    catch (err) { setErro(mensagemDeErro(err)); }
    finally { setEnviando(false); }
  }

  return (
    <div className="auth">
      <h1>Criar conta da imobiliária</h1>
      <p>Você será o gestor e poderá cadastrar os corretores depois.</p>
      <form className="f" onSubmit={enviar}>
        <div><label htmlFor="i">Nome da imobiliária</label><input className="input" id="i" {...campo("imobiliaria")} /></div>
        <div><label htmlFor="n">Seu nome</label><input className="input" id="n" {...campo("nome")} /></div>
        <div><label htmlFor="e">E-mail</label><input className="input" id="e" type="email" autoComplete="username" {...campo("email")} /></div>
        <div><label htmlFor="s">Senha</label><input className="input" id="s" type="password" autoComplete="new-password" minLength={8} placeholder="Mínimo de 8 caracteres" {...campo("senha")} /></div>
        {erro && <div className="erro" role="alert">{erro}</div>}
        <button className={`btn pri ${enviando ? "load" : ""}`} disabled={enviando}>Criar conta</button>
      </form>
      <p className="alt">Já tem conta? <Link to="/login">Entrar</Link></p>
    </div>
  );
}
