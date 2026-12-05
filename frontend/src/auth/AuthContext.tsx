import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../api/client";
import { Usuario } from "../api/types";

interface Auth {
  user: Usuario | null;
  carregando: boolean;
  login(email: string, senha: string): Promise<Usuario>;
  registrar(d: { imobiliaria: string; nome: string; email: string; senha: string }): Promise<Usuario>;
  logout(): Promise<void>;
  recarregar(): Promise<void>;
}

const Ctx = createContext<Auth>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  const recarregar = useCallback(async () => {
    try {
      setUser((await api<{ usuario: Usuario }>("/auth/me")).usuario);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => { recarregar().finally(() => setCarregando(false)); }, [recarregar]);

  const entrar = async (caminho: string, body: unknown) => {
    const { usuario } = await api<{ usuario: Usuario }>(caminho, { body });
    setUser(usuario);
    return usuario;
  };

  const valor: Auth = {
    user, carregando, recarregar,
    login: (email, senha) => entrar("/auth/login", { email, senha }),
    registrar: (d) => entrar("/auth/registrar", d),
    logout: async () => { await api("/auth/logout", { method: "POST" }); setUser(null); },
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
