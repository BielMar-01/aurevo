# Como contribuir

## Padrão de commits (Conventional Commits)

```
tipo(escopo): descrição em português, no presente, sem ponto final
```

| Tipo | Quando usar |
| --- | --- |
| `feat` | funcionalidade nova |
| `fix` | correção de erro |
| `docs` | só documentação |
| `style` | formatação, sem mudar comportamento |
| `refactor` | reorganização, sem funcionalidade nova nem correção |
| `perf` | desempenho |
| `test` | testes |
| `build` | dependências e empacotamento |
| `ci` | pipeline de integração |
| `chore` | manutenção geral |
| `revert` | desfaz um commit |

Escopos (obrigatórios): `web`, `core`, `db`, `docs`, `ci`, `repo`, `deps`.

Exemplos:

```
feat(core): adiciona cálculo do dinheiro livre
fix(db): impede membro de assumir item compartilhado
build(deps): atualiza o Next.js
```

Mudança que quebra compatibilidade leva `!` depois do escopo: `feat(db)!: ...`.

O padrão é conferido por commitlint no gancho `commit-msg` (instalado pelo `pnpm install`) e, em pull requests, no CI.

## Antes de enviar

```
pnpm check
```

Roda lint, tipos, testes e build.
