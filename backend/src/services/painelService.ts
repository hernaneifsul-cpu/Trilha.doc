import { config } from "../config";
import { AppError } from "../errors";
import { painelRepository } from "../repositories/painelRepository";
import { usuarioRepository } from "../repositories/usuarioRepository";
import { ETAPAS } from "./negociacaoService";
import { situacaoPrazo } from "./prazo";

type U = NonNullable<Express.Request["user"]>;

// Faixa de carga saudável por corretor (definida no escopo do produto).
const CARGA = { min: 7, max: 12 };

export const painelService = {
  async obter(u: U) {
    if (u.papel !== "GESTOR") throw new AppError(403, "Apenas o gestor acessa o painel");
    const [ativas, usuarios, dispensas] = await Promise.all([
      painelRepository.negociacoesAtivas(u.imobiliariaId),
      usuarioRepository.listarPorImobiliaria(u.imobiliariaId),
      painelRepository.dispensasPorResponsavel(u.imobiliariaId),
    ]);

    const carga = usuarios
      .filter((x) => x.papel === "CORRETOR" && x.ativo)
      .map((c) => {
        const total = ativas.filter((n) => n.responsavelId === c.id).length;
        const situacao = total >= CARGA.max ? "NO_LIMITE" : total < CARGA.min ? "COM_FOLGA" : "NA_FAIXA";
        return { id: c.id, nome: c.nome, ativas: total, situacao, dispensas: dispensas[c.id] ?? 0 };
      })
      .sort((a, b) => b.ativas - a.ativas);

    const porEtapa = [1, 2, 3, 4, 5].map((e) => ({
      etapa: e, nome: ETAPAS[e - 1], total: ativas.filter((n) => n.etapaAtual === e).length,
    }));

    // Mesma regra do detalhe: o alerta vale até a etapa de registro (5).
    const prazos = ativas
      .filter((n) => n.etapaAtual < 5)
      .flatMap((n) =>
        n.itens.flatMap((i) => {
          const p = situacaoPrazo(i, config.ALERTA_DIAS);
          if (!p.situacao || p.situacao === "EM_DIA") return [];
          return [{
            negociacaoId: n.id, imovel: n.imovel.endereco, responsavel: n.responsavel.nome,
            documento: i.nome, vencimento: p.vencimento, diasRestantes: p.diasRestantes, situacao: p.situacao,
          }];
        }),
      )
      .sort((a, b) => a.diasRestantes! - b.diasRestantes!);

    return {
      totais: {
        ativas: ativas.length,
        prazosVencidos: prazos.filter((p) => p.situacao === "VENCIDO").length,
        prazosEmAtencao: prazos.filter((p) => p.situacao === "ATENCAO").length,
      },
      faixaCarga: CARGA,
      carga, porEtapa, prazos,
    };
  },
};
