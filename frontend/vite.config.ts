import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// O proxy manda /api para a API em 3333: o navegador vê uma origem só (sem CORS, cookie simples).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": "http://localhost:3333" } },
});
