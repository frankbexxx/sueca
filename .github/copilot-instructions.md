# SUECÃO — instruções do Copilot

Ler primeiro [AGENTS.md](../AGENTS.md), [docs/INDEX.md](../docs/INDEX.md) e [docs/product/DEVELOPMENT_RULES.md](../docs/product/DEVELOPMENT_RULES.md). Em conflito, prevalecem esses documentos e a decisão do autor.

A Release 01 são quatro jogos solo: Sueca, Hearts, Spades e King. A stack é React, TypeScript, Phaser e Capacitor. O gestor de pacotes do frontend é npm. A IA desta release é local. A entrada multiplayer fica visível, indisponível e com o texto «Brevemente», sem autenticação nem ligações.

## Estrutura

- **`frontend/`** — aplicação React/TypeScript, menus e mesa
- **`sueca-ai/`** — serviço Python existente e opcional; não é dependência da Release 01
- **`backend/`** — API multiplayer preservada e fora desta release
- **`docs/`** — documentação; o estado actual está em `docs/STATUS.md`

## Frontend

- Componentes funcionais, com CSS no mesmo sítio
- Texto através de `useLanguage`; não gravar cadeias fixas na interface
- Regras no modelo, não na UI
- CSS em BEM; mobile-first
- Phaser é o único renderer de gameplay em desenvolvimento activo
- React cobre menus, HUD, modais, overlays e acessibilidade
- O renderer DOM de gameplay está descontinuado: preservar o código, o fallback e o multiplayer existente, sem os evoluir e sem corrigir os seus defeitos visuais
- Não retomar o renderer DOM sem autorização do autor
- A validação visual dos quatro jogos usa Phaser

Detalhe: [.github/instructions/typescript-react.instructions.md](instructions/typescript-react.instructions.md).

## Serviço Python existente

Quando a tarefa for dentro de `sueca-ai/`:

- estado imutável
- ordem canónica de jogadas
- tipos explícitos
- motor sem I/O; FastAPI só na camada HTTP
- heurísticas com testes

Essas instruções não tornam o serviço obrigatório. Detalhe: [.github/instructions/python-ai.instructions.md](instructions/python-ai.instructions.md).

## Comandos do frontend

```bash
cd frontend
npm ci
npm start
npm test -- --watchAll=false
```

## Documentos

| Documento | Função |
|-----------|--------|
| [AGENTS.md](../AGENTS.md) | Regras dos agentes |
| [docs/INDEX.md](../docs/INDEX.md) | Índice |
| [docs/STATUS.md](../docs/STATUS.md) | Estado actual |
| [docs/plan/RELEASE_01_ROADMAP.md](../docs/plan/RELEASE_01_ROADMAP.md) | Roadmap activo |
| [docs/rules/](../docs/rules/) | Regras dos quatro jogos |

**Actualizado:** 2026-12-08.
