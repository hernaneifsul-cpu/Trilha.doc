export class AppError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}
export const naoEncontrado = (msg = "Não encontrado") => new AppError(404, msg);
