const dh = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const d = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });

export const dataHora = (iso: string) => dh.format(new Date(iso)).replace(".", "");
export const dataCurta = (iso: string) => d.format(new Date(iso)).replace(".", "");
// Datas de calendário (emissão/vencimento) vêm em UTC: não deslocar pelo fuso.
export const dataCivil = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "UTC" });
export const hojeIso = () => new Date().toLocaleDateString("sv-SE");
export const mascararCpf = (c: string | null) => (c && c.length === 11 ? `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**` : "");
export const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

export const formatarCpf = (v: string) =>
  v.replace(/\D/g, "").slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
