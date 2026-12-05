import { FormEvent, useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { api, mensagemDeErro } from "../api/client";
import { NegociacaoDetalhe, TipoNegocio } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { ListaPartes, ParteForm } from "../components/ListaPartes";
import { Select } from "../components/Select";
import { useToast } from "../components/Toast";

const TIPOS_IMOVEL = [
  { valor: "APARTAMENTO", rotulo: "Apartamento" }, { valor: "CASA", rotulo: "Casa" },
  { valor: "TERRENO", rotulo: "Terreno" }, { valor: "OUTRO", rotulo: "Outro" },
];
const vazia = (): ParteForm[] => [{ nome: "", cpf: "" }];
const semMascara = (c: string) => c.replace(/\D/g, "");

export default function NovaNegociacao() {
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [endereco, setEndereco] = useState("");
  const [matricula, setMatricula] = useState("");
  const [tipoImovel, setTipoImovel] = useState("APARTAMENTO");
  const [tipos, setTipos] = useState<TipoNegocio[] | null>(null);
  const [tipoId, setTipoId] = useState("");
  const [compradores, setCompradores] = useState(vazia);
  const [vendedores, setVendedores] = useState(vazia);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Os tipos são da imobiliária (o gestor pode ter criado outros além dos de fábrica).
  useEffect(() => {
    api<{ tipos: TipoNegocio[] }>("/tipos-negociacao")
      .then((r) => { setTipos(r.tipos); setTipoId(r.tipos[0]?.id ?? ""); })
      .catch((e) => setErro(mensagemDeErro(e)));
  }, []);

  // Só corretores criam negociações (o gestor acompanha).
  if (user?.papel !== "CORRETOR") return <Navigate to="/negociacoes" replace />;
  const tipoAtual = tipos?.find((t) => t.id === tipoId);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const cpfInvalido = [...compradores, ...vendedores].some((p) => p.cpf && semMascara(p.cpf).length !== 11);
    if (cpfInvalido) return setErro("Há um CPF incompleto. Preencha os 11 dígitos ou deixe o campo vazio.");
    setErro(""); setEnviando(true);
    const partes = (l: ParteForm[]) => l.map((p) => ({ nome: p.nome.trim(), cpf: p.cpf || undefined }));
    try {
      const r = await api<{ negociacao: NegociacaoDetalhe }>("/negociacoes", {
        body: { endereco: endereco.trim(), matricula: matricula.trim() || undefined, tipoImovel, tipoId, compradores: partes(compradores), vendedores: partes(vendedores) },
      });
      toast("Negociação criada");
      nav(`/negociacoes/${r.negociacao.id}`);
    } catch (err) { setErro(mensagemDeErro(err)); setEnviando(false); }
  }

  return (
    <form className="fm" onSubmit={enviar}>
      <div className="ph"><div><h1>Nova negociação</h1><p>A trilha começa na proposta aceita.</p></div></div>
      <div className="f">
        <div><label htmlFor="end">Endereço do imóvel</label>
          <input id="end" className="input" placeholder="Rua, número, complemento, cidade" minLength={5} required value={endereco} onChange={(e) => setEndereco(e.target.value)} /></div>
        <div><label>Tipo do imóvel</label><Select rotulo="Tipo do imóvel" valor={tipoImovel} onChange={setTipoImovel} opcoes={TIPOS_IMOVEL} /></div>
        <div><label htmlFor="mat">Matrícula (opcional)</label>
          <input id="mat" className="input" value={matricula} onChange={(e) => setMatricula(e.target.value)} /></div>
        <div><label>Tipo de negociação</label>
          {tipos === null ? <p className="small">Carregando tipos…</p>
            : tipos.length === 0 ? <p className="small">Sua imobiliária não tem nenhum tipo ativo. Peça ao gestor para ativar um.</p>
            : <>
                <Select rotulo="Tipo de negociação" valor={tipoId} onChange={setTipoId} opcoes={tipos.map((t) => ({ valor: t.id, rotulo: t.nome }))} />
                {tipoAtual && <p className="small" style={{ marginTop: 6 }}>O checklist deste tipo tem {tipoAtual.totalItens} documentos e é criado junto com a negociação.</p>}
              </>}
        </div>
      </div>

      <ListaPartes titulo="Compradores" rotulo="Comprador" valor={compradores} onChange={setCompradores} />
      <ListaPartes titulo="Vendedores" rotulo="Vendedor" valor={vendedores} onChange={setVendedores} />

      {erro && <div className="erro" style={{ marginTop: 24 }} role="alert">{erro}</div>}
      <div className="ctas" style={{ marginTop: 40 }}>
        <button className={`btn pri lg ${enviando ? "load" : ""}`} disabled={enviando || !tipoId}>Criar negociação</button>
        <Link className="btn quiet lg" to="/negociacoes">Cancelar</Link>
      </div>
    </form>
  );
}
