import { RefObject, useEffect } from "react";

// Marca com a classe "in" cada elemento .rv quando ele entra na tela (uma vez só).
export function useReveal(raiz: RefObject<HTMLElement>) {
  useEffect(() => {
    const els = raiz.current?.querySelectorAll(".rv");
    if (!els?.length) return;
    const io = new IntersectionObserver(
      (entradas) => entradas.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
      { threshold: 0.2 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [raiz]);
}
