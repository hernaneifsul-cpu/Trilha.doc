import multer from "multer";

// Em memória para validar o conteúdo antes de gravar em disco. Limite: 10 MB, um arquivo.
export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } }).single("arquivo");
