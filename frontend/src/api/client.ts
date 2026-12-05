export class ApiError extends Error {
  constructor(public status: number, message: string, public codigo?: string, public campos?: Record<string, string[]>) {
    super(message);
  }
}

type Opcoes = { method?: string; body?: unknown };

// Toda chamada à API passa por aqui: cookie de sessão, JSON e erros padronizados.
export async function api<T>(caminho: string, { method, body }: Opcoes = {}): Promise<T> {
  const multipart = body instanceof FormData; // upload de arquivo
  const res = await fetch(`/api${caminho}`, {
    method: method ?? (body ? "POST" : "GET"),
    credentials: "include",
    headers: body && !multipart ? { "Content-Type": "application/json" } : undefined,
    body: body ? (multipart ? body : JSON.stringify(body)) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const dados = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, dados?.erro ?? "Algo deu errado. Tente novamente.", dados?.codigo, dados?.campos);
  return dados as T;
}

// Mensagem pronta para mostrar na tela (inclui o detalhe dos campos inválidos).
export function mensagemDeErro(e: unknown): string {
  if (e instanceof ApiError) {
    const campos = e.campos ? Object.values(e.campos).flat().join(" ") : "";
    return campos ? `${e.message}: ${campos}` : e.message;
  }
  return "Não foi possível conectar ao servidor.";
}
