# SUECÂO — Prompts de implementação

**Histórico em relação à Release 01.** O plano activo é [../RELEASE_01_ROADMAP.md](../RELEASE_01_ROADMAP.md). As ordens abaixo ficam preservadas como referência técnica. P5 e o deploy web não são trabalho actual. P6 permanece adiado.

**Plano:** [PLAN_GLOBAL.md](../PLAN_GLOBAL.md) · **Estado:** [STATUS.md](../../STATUS.md)

## Ordem activa — Shell navigation (N1–N7)

| Etapa | Ficheiro | Prioridade |
|-------|----------|------------|
| N1 | [N1-shell-nav.md](N1-shell-nav.md) | **Agora** — 7 tabs, ShellRouter |
| N2 | [N2-screen-split.md](N2-screen-split.md) | Stats/Settings/Profile |
| N3 | [N3-game-setup.md](N3-game-setup.md) | GameSetup + Voltar |
| N4 | [N4-history.md](N4-history.md) | Histórico + fixar |
| N5 | [N5-themes.md](N5-themes.md) | Temas visuais |
| N6 | [N6-exit-app.md](N6-exit-app.md) | Sair APP |
| N7 | [N7-shell-qa.md](N7-shell-qa.md) | QA + RELEASE_CHECK |

## Ordem activa (Play Store + P5)

| Etapa | Ficheiro | Prioridade |
|-------|----------|------------|
| P0 | [P0-assets.md](P0-assets.md) | **Agora** — packs itch.io |
| P1 | [P1-spades-hearts.md](P1-spades-hearts.md) | MVP regras |
| P3 | [P3-mobile-chrome.md](P3-mobile-chrome.md) | Menus, safe area |
| P4 | [P4-capacitor.md](P4-capacitor.md) | AAB |
| P5 | [P5-backend-mp.md](P5-backend-mp.md) | **Obrigatório** |
| P6 | [P6-monetization.md](P6-monetization.md) | **Adiado** |
| P7 | [P7-play-compliance.md](P7-play-compliance.md) | Legal |
| P8 | [P8-qa-release.md](P8-qa-release.md) | QA + internal track |

## UI / mesa

- Mesa: `frontend/src/components/table/*` + `GameBoard.css` — **pode alterar com propósito** (tokens, packs UX, legibilidade mobile).
- Menus/modais: preferir assets comprados + `design-tokens.css`.

## Concluídos (arquivo)

Prompts **E1–E5** (sessão unificada, variantes, selector): `docs/_archives/plan-prompts-e/` — referência histórica apenas.

## Congelado

- IA externa: `docs/_archives/parallel-ai/`
- Não editar o ficheiro `.plan.md` do Cursor.
