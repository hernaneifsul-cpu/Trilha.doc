import { createContext, ReactNode, useCallback, useContext, useRef, useState } from "react";

const Ctx = createContext<(mensagem: string) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState("");
  const [on, setOn] = useState(false);
  const t = useRef<number>();
  const mostrar = useCallback((m: string) => {
    setMsg(m); setOn(true);
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setOn(false), 2800);
  }, []);
  return <Ctx.Provider value={mostrar}>{children}<div id="toast" role="status" className={on ? "on" : ""}>{msg}</div></Ctx.Provider>;
}
