import { defineConfig } from "vitest/config";

// Cada arquivo sobe um Postgres inteiro em memória (PGlite). Em paralelo, os processos
// caíam de vez em quando; um arquivo por vez é estável.
export default defineConfig({
  test: {
    fileParallelism: false,
    // A preparação aplica todas as migrações: na CI já passou dos 10 s padrão, e cresce a cada uma.
    hookTimeout: 60_000,
  },
});
