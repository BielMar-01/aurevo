/** Padrão de commits da Aurevo. Detalhes em CONTRIBUTING.md. */
const config = {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "scope-enum": [2, "always", ["web", "core", "db", "docs", "ci", "repo", "deps"]],
    "scope-empty": [2, "never"],
    // Descrições em português podem começar com siglas (RLS, PWA, CI).
    "subject-case": [0],
    "header-max-length": [2, "always", 100],
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};

export default config;
