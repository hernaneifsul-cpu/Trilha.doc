import { Link, NavLink, Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

function Marca() {
  return <Link to="/" className="logo"><i />Trilha.Doc</Link>;
}

function Iniciais({ nome }: { nome: string }) {
  return <span className="av">{nome.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}</span>;
}

// Páginas sem menu: login, cadastro e troca de senha.
export function LayoutPublico() {
  const { user, logout } = useAuth();
  return (
    <>
      <header className="top"><div className="wrap">
        <Marca /><nav className="tabs" />
        <div className="who">
          {user ? <button className="sair" onClick={logout}>Sair</button> : <><Link className="btn link" to="/login">Entrar</Link><Link className="btn pri sm" to="/cadastro">Criar conta</Link></>}
        </div>
      </div></header>
      <main className="wrap"><Outlet /></main>
    </>
  );
}

// Área logada: exige sessão e senha definitiva.
export function LayoutApp() {
  const { user, carregando, logout } = useAuth();
  if (carregando) return <main className="wrap"><p className="lead" style={{ paddingTop: 48 }}>Carregando…</p></main>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.trocarSenha) return <Navigate to="/trocar-senha" replace />;
  return (
    <>
      <header className="top"><div className="wrap">
        <Marca />
        <nav className="tabs">
          {user.papel === "GESTOR" && <NavLink className="tab" to="/painel">Painel</NavLink>}
          <NavLink className="tab" to="/negociacoes">Negociações</NavLink>
          {user.papel === "GESTOR" && <NavLink className="tab" to="/checklists">Checklists</NavLink>}
          {user.papel === "GESTOR" && <NavLink className="tab" to="/equipe">Equipe</NavLink>}
        </nav>
        <div className="who">{user.nome}<Iniciais nome={user.nome} /><button className="sair" onClick={logout}>Sair</button></div>
      </div></header>
      <main className="wrap"><Outlet /></main>
    </>
  );
}
