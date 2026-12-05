import { useEffect, useState } from "react";
import { api } from "../api/client";
import { ETAPAS, Item, ModeloItemDto, ParteChecklist, Usuario } from "../api/types";
import { hojeIso } from "../format";
import { Modal } from "./Modal";
import { Select } from "./Select";

type Fecha = { onFechar: () => void };

export function DlgConfirmar(p: Fecha & { titulo: string; texto: string; rotulo: string; onConfirmar: () => Promise<void> }) {
  return <Modal titulo={p.titulo} descricao={p.texto} rotulo={p.rotulo} onConfirmar={p.onConfirmar} onFechar={p.onFechar} />;
}

// Rejeitar documento e cancelar negociação: o motivo é obrigatório.
export function DlgMotivo(p: Fecha & { titulo: string; texto: string; rotulo: string; minimo: number; perigo?: boolean; onConfirmar: (m: string) => Promise<void> }) {
  const [m, setM] = useState("");
  return (
    <Modal titulo={p.titulo} descricao={p.texto} rotulo={p.rotulo} perigo={p.perigo ?? true} onFechar={p.onFechar} onConfirmar={() => p.onConfirmar(m.trim())}>
      <div><label htmlFor="mot">Motivo</label>
        <textarea id="mot" className="input" rows={3} value={m} minLength={p.minimo} required onChange={(e) => setM(e.target.value)} /></div>
    </Modal>
  );
}

const CampoData = ({ valor, set }: { valor: string; set: (v: string) => void }) => (
  <div><label htmlFor="emi">Data de emissão</label>
    <input id="emi" type="date" className="input" max={hojeIso()} value={valor} required onChange={(e) => set(e.target.value)} />
    <p className="small" style={{ marginTop: 6 }}>O vencimento é calculado a partir desta data.</p></div>
);

export function DlgArquivo(p: Fecha & { item: Item; onConfirmar: (f: File, data?: string) => Promise<void> }) {
  const [file, setFile] = useState<File | null>(null);
  const [data, setData] = useState(p.item.dataEmissao?.slice(0, 10) ?? "");
  return (
    <Modal titulo="Enviar documento" descricao={p.item.nome} rotulo="Enviar" onFechar={p.onFechar}
      onConfirmar={async () => {
        if (!file) throw new Error("Escolha um arquivo");
        if (file.size > 10 * 1024 * 1024) throw new Error("O arquivo excede o limite de 10 MB");
        await p.onConfirmar(file, p.item.validadeDias ? data : undefined);
      }}>
      <div><label htmlFor="arq">Arquivo (PDF, JPG ou PNG, até 10 MB)</label>
        <input id="arq" type="file" className="input" accept=".pdf,.jpg,.jpeg,.png" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
      {p.item.validadeDias && <CampoData valor={data} set={setData} />}
    </Modal>
  );
}

export function DlgEmissao(p: Fecha & { item: Item; onConfirmar: (data: string) => Promise<void> }) {
  const [data, setData] = useState(p.item.dataEmissao?.slice(0, 10) ?? "");
  return (
    <Modal titulo="Alterar data de emissão" descricao={p.item.nome} rotulo="Salvar" onFechar={p.onFechar} onConfirmar={() => p.onConfirmar(data)}>
      <CampoData valor={data} set={setData} />
    </Modal>
  );
}

export function DlgReatribuir(p: Fecha & { atualId: string; onConfirmar: (id: string) => Promise<void> }) {
  const [corretores, setCorretores] = useState<Usuario[] | null>(null);
  const [id, setId] = useState("");
  useEffect(() => {
    api<{ usuarios: Usuario[] }>("/usuarios").then((r) => {
      const lista = r.usuarios.filter((u) => u.papel === "CORRETOR" && u.id !== p.atualId);
      setCorretores(lista); setId(lista[0]?.id ?? "");
    });
  }, [p.atualId]);
  return (
    <Modal titulo="Reatribuir negociação" descricao="A troca fica registrada no histórico." rotulo="Reatribuir" onFechar={p.onFechar}
      onConfirmar={async () => { if (!id) throw new Error("Não há outro corretor disponível"); await p.onConfirmar(id); }}>
      {corretores === null ? <p className="small">Carregando corretores…</p>
        : corretores.length === 0 ? <p className="small">Não há outro corretor ativo. Crie um na tela Equipe.</p>
        : <div><label>Novo responsável</label><Select rotulo="Novo responsável" valor={id} onChange={setId} opcoes={corretores.map((c) => ({ valor: c.id, rotulo: c.nome }))} /></div>}
    </Modal>
  );
}

// Sem caracteres ambíguos (0/O, 1/l/I) para a senha provisória ser fácil de ditar.
const gerarSenha = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");

export function DlgCorretor(p: Fecha & { onConfirmar: (d: { nome: string; email: string; senhaProvisoria: string }) => Promise<void> }) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState(gerarSenha);
  return (
    <Modal titulo="Novo corretor" descricao="O corretor entra com a senha provisória e define a própria senha no primeiro acesso." rotulo="Criar conta"
      onFechar={p.onFechar} onConfirmar={() => p.onConfirmar({ nome: nome.trim(), email: email.trim(), senhaProvisoria: senha })}>
      <div><label htmlFor="cn">Nome</label><input id="cn" className="input" required minLength={2} value={nome} onChange={(e) => setNome(e.target.value)} /></div>
      <div><label htmlFor="ce">E-mail</label><input id="ce" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div><label htmlFor="cs">Senha provisória</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input id="cs" className="input" required minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} />
          <button type="button" className="btn" onClick={() => setSenha(gerarSenha())}>Gerar</button>
        </div>
        <p className="small" style={{ marginTop: 6 }}>Anote ou envie ao corretor agora: depois de criada, ela não aparece mais.</p></div>
    </Modal>
  );
}

export function DlgTipoNovo(p: Fecha & { tipos: { id: string; nome: string }[]; onConfirmar: (nome: string, copiarDeId: string) => Promise<void> }) {
  const [nome, setNome] = useState("");
  const [origem, setOrigem] = useState(p.tipos[0]?.id ?? "");
  return (
    <Modal titulo="Novo tipo de negociação" descricao="O novo tipo começa como uma cópia do checklist que você escolher. Depois é só ajustar." rotulo="Criar tipo"
      onFechar={p.onFechar} onConfirmar={() => p.onConfirmar(nome.trim(), origem)}>
      <div><label htmlFor="tn">Nome</label><input id="tn" className="input" required minLength={2} placeholder="Ex.: Permuta" value={nome} onChange={(e) => setNome(e.target.value)} /></div>
      <div><label>Copiar o checklist de</label>
        <Select rotulo="Copiar o checklist de" valor={origem} onChange={setOrigem} opcoes={p.tipos.map((t) => ({ valor: t.id, rotulo: t.nome }))} /></div>
    </Modal>
  );
}

export function DlgNome(p: Fecha & { atual: string; onConfirmar: (nome: string) => Promise<void> }) {
  const [nome, setNome] = useState(p.atual);
  return (
    <Modal titulo="Renomear tipo" rotulo="Salvar" onFechar={p.onFechar} onConfirmar={() => p.onConfirmar(nome.trim())}>
      <div><label htmlFor="rn">Nome</label><input id="rn" className="input" required minLength={2} value={nome} onChange={(e) => setNome(e.target.value)} /></div>
    </Modal>
  );
}

export type DadosItem = { nome: string; etapa: number; parte: ParteChecklist; obrigatorio: boolean; validadeDias: number | null };
const PARTES: { valor: ParteChecklist; rotulo: string }[] = [
  { valor: "COMPRADOR", rotulo: "Comprador" }, { valor: "VENDEDOR", rotulo: "Vendedor" },
  { valor: "IMOVEL", rotulo: "Imóvel" }, { valor: "NEGOCIACAO", rotulo: "Negociação" },
];

export function DlgItem(p: Fecha & { item?: ModeloItemDto; descricao?: string; onConfirmar: (d: DadosItem) => Promise<void> }) {
  const [nome, setNome] = useState(p.item?.nome ?? "");
  const [etapa, setEtapa] = useState(p.item?.etapa ?? 2);
  const [parte, setParte] = useState<ParteChecklist>(p.item?.parte ?? "COMPRADOR");
  const [obrigatorio, setObrigatorio] = useState(p.item?.obrigatorio ?? true);
  const [validade, setValidade] = useState(p.item?.validadeDias?.toString() ?? "");
  return (
    <Modal titulo={p.item ? "Editar documento" : "Adicionar documento"} descricao={p.descricao ?? "Vale para as próximas negociações deste tipo. As que já estão em andamento não mudam."}
      rotulo={p.item ? "Salvar" : "Adicionar"} onFechar={p.onFechar}
      onConfirmar={() => p.onConfirmar({ nome: nome.trim(), etapa, parte, obrigatorio, validadeDias: validade.trim() ? Number(validade) : null })}>
      <div><label htmlFor="in">Nome do documento</label><input id="in" className="input" required minLength={2} value={nome} onChange={(e) => setNome(e.target.value)} /></div>
      <div><label>Etapa em que é exigido</label>
        <Select rotulo="Etapa" valor={etapa} onChange={setEtapa} opcoes={ETAPAS.slice(0, 5).map((n, i) => ({ valor: i + 1, rotulo: n }))} /></div>
      <div><label>De quem é</label><Select rotulo="De quem é" valor={parte} onChange={setParte} opcoes={PARTES} /></div>
      <div><label htmlFor="iv">Validade em dias (vazio = sem validade)</label>
        <input id="iv" className="input" type="number" min={1} max={3650} value={validade} onChange={(e) => setValidade(e.target.value)} /></div>
      <label className="ck"><input type="checkbox" checked={obrigatorio} onChange={(e) => setObrigatorio(e.target.checked)} /> Documento obrigatório (bloqueia o avanço de etapa)</label>
    </Modal>
  );
}

// Passa todas as negociações em andamento de um corretor para outro (pré-requisito para desativá-lo).
export function DlgReatribuirLote(p: Fecha & { nome: string; total: number; destinos: Usuario[]; onConfirmar: (paraId: string) => Promise<void> }) {
  const [id, setId] = useState(p.destinos[0]?.id ?? "");
  return (
    <Modal titulo={`Reatribuir as negociações de ${p.nome}`} rotulo={`Reatribuir ${p.total}`} onFechar={p.onFechar}
      descricao={`${p.nome} tem ${p.total} ${p.total === 1 ? "negociação" : "negociações"} em andamento. Cada troca fica registrada no histórico. Depois disso, você poderá desativar a conta.`}
      onConfirmar={async () => { if (!id) throw new Error("Não há outro corretor ativo para receber as negociações"); await p.onConfirmar(id); }}>
      {p.destinos.length === 0
        ? <p className="small">Não há outro corretor ativo. Crie um corretor antes de reatribuir.</p>
        : <div><label>Passar todas para</label>
            <Select rotulo="Passar todas para" valor={id} onChange={setId} opcoes={p.destinos.map((d) => ({ valor: d.id, rotulo: d.nome }))} /></div>}
    </Modal>
  );
}
