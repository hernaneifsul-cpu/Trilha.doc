import { defineConfig } from "vitest/config";

// Só testes sem banco (regras puras): não precisa de PostgreSQL.
export default defineConfig({ test: { include: ["src/**/*.test.ts"] } });
