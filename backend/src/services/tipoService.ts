import { tipoRepository } from "../repositories/tipoRepository";

type U = NonNullable<Express.Request["user"]>;

export const tipoService = {
  // Tipos ativos da imobiliária do usuário (corretor e gestor usam na criação de negociações).
  async listar(u: U) {
    const tipos = await tipoRepository.listarAtivos(u.imobiliariaId);
    return tipos.map((t) => ({ id: t.id, nome: t.nome, totalItens: t._count.itens }));
  },
};
