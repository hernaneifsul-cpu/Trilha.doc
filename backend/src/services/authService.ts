import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { Usuario } from "@prisma/client";
import { config } from "../config";
import { AppError } from "../errors";
import { usuarioRepository as repo } from "../repositories/usuarioRepository";

// Hash descartável: login de e-mail inexistente gasta o mesmo tempo de um existente.
const HASH_FALSO = bcrypt.hashSync("senha-descartavel", 12);

export const usuarioPublico = (u: Usuario) => ({
  id: u.id, nome: u.nome, email: u.email, papel: u.papel,
  imobiliariaId: u.imobiliariaId, trocarSenha: u.trocarSenha,
});

const gerarToken = (userId: string) =>
  jwt.sign({ sub: userId }, config.JWT_SECRET, { expiresIn: `${config.sessaoHoras}h` });

export const authService = {
  async registrar(d: { imobiliaria: string; nome: string; email: string; senha: string }) {
    if (await repo.findByEmail(d.email)) throw new AppError(409, "Este e-mail já está cadastrado");
    const senhaHash = await bcrypt.hash(d.senha, 12);
    const criada = await repo.criarImobiliariaComGestor({ imobiliaria: d.imobiliaria, nome: d.nome, email: d.email, senhaHash });
    const gestor = criada.usuarios[0];
    return { usuario: usuarioPublico(gestor), token: gerarToken(gestor.id) };
  },

  async login(email: string, senha: string) {
    const u = await repo.findByEmail(email);
    const ok = await bcrypt.compare(senha, u?.senhaHash ?? HASH_FALSO);
    if (!u || !u.ativo || !ok) throw new AppError(401, "E-mail ou senha incorretos");
    return { usuario: usuarioPublico(u), token: gerarToken(u.id) };
  },

  async trocarSenha(userId: string, atual: string, nova: string) {
    const u = await repo.findById(userId);
    if (!u || !(await bcrypt.compare(atual, u.senhaHash))) throw new AppError(400, "A senha atual está incorreta");
    if (atual === nova) throw new AppError(400, "A nova senha precisa ser diferente da atual");
    await repo.atualizarSenha(userId, await bcrypt.hash(nova, 12));
  },

  verificarToken(token: string): string {
    try {
      return (jwt.verify(token, config.JWT_SECRET) as { sub: string }).sub;
    } catch {
      throw new AppError(401, "Sessão expirada. Entre novamente.");
    }
  },
};
