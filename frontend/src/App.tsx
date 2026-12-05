import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import { LayoutApp, LayoutPublico } from "./components/Layouts";
import Cadastro from "./pages/Cadastro";
import Checklists from "./pages/Checklists";
import Equipe from "./pages/Equipe";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import NegociacaoDetalhe from "./pages/NegociacaoDetalhe";
import NovaNegociacao from "./pages/NovaNegociacao";
import Painel from "./pages/Painel";
import Negociacoes from "./pages/Negociacoes";
import TrocarSenha from "./pages/TrocarSenha";

function Inicio() {
  const { user, carregando } = useAuth();
  if (carregando) return null;
  if (!user) return <Landing />;
  return <Navigate to={user.papel === "GESTOR" ? "/painel" : "/negociacoes"} replace />;
}

// Telas exclusivas do gestor.
function SoGestor({ children }: { children: JSX.Element }) {
  const { user } = useAuth();
  return user?.papel === "GESTOR" ? children : <Navigate to="/negociacoes" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<LayoutPublico />}>
        <Route path="/" element={<Inicio />} />
        <Route path="/login" element={<Login />} />
        <Route path="/cadastro" element={<Cadastro />} />
        <Route path="/trocar-senha" element={<TrocarSenha />} />
      </Route>
      <Route element={<LayoutApp />}>
        <Route path="/painel" element={<SoGestor><Painel /></SoGestor>} />
        <Route path="/checklists" element={<SoGestor><Checklists /></SoGestor>} />
        <Route path="/equipe" element={<SoGestor><Equipe /></SoGestor>} />
        <Route path="/negociacoes" element={<Negociacoes />} />
        <Route path="/negociacoes/nova" element={<NovaNegociacao />} />
        <Route path="/negociacoes/:id" element={<NegociacaoDetalhe />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
